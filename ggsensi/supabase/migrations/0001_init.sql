-- GGSENSI schema. Personal history is NOT here: it stays on the player's device.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 2 and 24),
  created_at timestamptz not null default now()
);

create table public.public_configs (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 60),
  description text not null default '' check (char_length(description) <= 400),
  brand text not null default '' check (char_length(brand) <= 60),
  device text not null default '' check (char_length(device) <= 60),
  weapons text[] not null check (cardinality(weapons) between 1 and 5),
  drag text not null check (drag in ('straight','diagonal','j','short','long','unknown')),
  fingers smallint not null check (fingers between 2 and 6),
  mode text not null check (mode in ('cs','br','x1','training','all')),
  tier text not null check (tier in ('low','medium','high','veryHigh')),
  "values" jsonb not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.public_configs (created_at desc);
create index on public.public_configs (owner);
create index on public.public_configs using gin (weapons);

create or replace function public.valid_values(v jsonb) returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(v) = 'object' and (select count(*) from jsonb_object_keys(v)) = 6
    and (select bool_and(coalesce(jsonb_typeof(v -> k) = 'number' and (v ->> k)::numeric between 0 and 200 and (v ->> k)::numeric % 1 = 0, false))
         from unnest(array['general','redDot','scope2x','scope4x','sniper','freeLook']) k);
$$;
alter table public.public_configs add constraint values_ok check (public.valid_values("values"));

create table public.share_links (
  slug text primary key default replace(gen_random_uuid()::text, '-', ''),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  payload jsonb not null check (pg_column_size(payload) < 2048 and public.valid_values(payload -> 'values')),
  created_at timestamptz not null default now()
);
create index on public.share_links (owner);

create table public.ratings (
  config uuid not null references public.public_configs (id) on delete cascade,
  rater uuid not null default auth.uid() references auth.users (id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  useful boolean,
  created_at timestamptz not null default now(),
  primary key (config, rater)
);
create table public.likes (
  config uuid not null references public.public_configs (id) on delete cascade,
  liker uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (config, liker)
);
create table public.saves (
  config uuid not null references public.public_configs (id) on delete cascade,
  saver uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (config, saver)
);
create table public.reports (
  config uuid not null references public.public_configs (id) on delete cascade,
  reporter uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason text not null check (reason in ('spam','offensive','false','other')),
  created_at timestamptz not null default now(),
  primary key (config, reporter)
);
create index on public.ratings (rater);
create index on public.likes (liker);
create index on public.saves (saver);
create index on public.reports (reporter);

-- Operational counters: reachable by the service role only.
create table public.daily_usage (
  day date not null, kind text not null check (kind in ('ai','ai_ip','generation')), subject text not null,
  used integer not null default 0 check (used >= 0),
  primary key (day, kind, subject)
);
create table public.ai_spend (month text primary key, usd numeric not null default 0);

alter table public.profiles enable row level security;
alter table public.public_configs enable row level security;
alter table public.share_links enable row level security;
alter table public.ratings enable row level security;
alter table public.likes enable row level security;
alter table public.saves enable row level security;
alter table public.reports enable row level security;
alter table public.daily_usage enable row level security;
alter table public.ai_spend enable row level security;

create policy "profiles are public" on public.profiles for select using (true);
create policy "own profile insert" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "own profile update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "visible configs" on public.public_configs for select using (not hidden or owner = (select auth.uid()));
create policy "own config insert" on public.public_configs for insert to authenticated with check (owner = (select auth.uid()) and not hidden);
create policy "own config delete" on public.public_configs for delete to authenticated using (owner = (select auth.uid()));

create policy "own links" on public.share_links for select to authenticated using (owner = (select auth.uid()));
create policy "own link insert" on public.share_links for insert to authenticated with check (owner = (select auth.uid()));
create policy "own link delete" on public.share_links for delete to authenticated using (owner = (select auth.uid()));

create policy "own rating read" on public.ratings for select to authenticated using (rater = (select auth.uid()));
create policy "rate others" on public.ratings for insert to authenticated with check (
  rater = (select auth.uid()) and exists (select 1 from public.public_configs c where c.id = config and c.owner <> (select auth.uid())));
create policy "own rating update" on public.ratings for update to authenticated using (rater = (select auth.uid())) with check (
  rater = (select auth.uid()) and exists (select 1 from public.public_configs c where c.id = config and c.owner <> (select auth.uid())));
create policy "own rating delete" on public.ratings for delete to authenticated using (rater = (select auth.uid()));

create policy "own like read" on public.likes for select to authenticated using (liker = (select auth.uid()));
create policy "own like insert" on public.likes for insert to authenticated with check (liker = (select auth.uid()));
create policy "own like delete" on public.likes for delete to authenticated using (liker = (select auth.uid()));
create policy "own save read" on public.saves for select to authenticated using (saver = (select auth.uid()));
create policy "own save insert" on public.saves for insert to authenticated with check (saver = (select auth.uid()));
create policy "own save delete" on public.saves for delete to authenticated using (saver = (select auth.uid()));
create policy "report once" on public.reports for insert to authenticated with check (reporter = (select auth.uid()));

-- Bayesian average: every post starts with 10 virtual ratings of 3 stars, so one 5-star
-- vote (3.18) cannot outrank fifty votes averaging 4.6 (4.33). Runs as owner to aggregate
-- votes without exposing who voted.
create view public.config_ranking as
  select c.id, c.title, c.description, c.brand, c.device, c.weapons, c.drag, c.fingers, c.mode, c.tier, c."values", c.created_at,
    c.owner = auth.uid() as mine, p.nickname,
    coalesce(r.n, 0)::int as rating_count, coalesce(round(r.avg, 2), 0)::float as rating_avg,
    ((10 * 3 + coalesce(r.total, 0))::numeric / (10 + coalesce(r.n, 0)))::float as score,
    coalesce(r.useful, 0)::int as useful_count,
    (select count(*) from public.likes l where l.config = c.id)::int as like_count
  from public.public_configs c
  join public.profiles p on p.id = c.owner
  left join lateral (select count(*) n, avg(stars) avg, sum(stars) total, count(*) filter (where useful) useful from public.ratings where config = c.id) r on true
  where not c.hidden;
grant select on public.config_ranking to anon, authenticated;

-- A link is readable only by whoever knows its slug; the table cannot be listed.
create function public.get_shared(p_slug text) returns jsonb language sql stable security definer set search_path = '' as $$
  select payload from public.share_links where slug = p_slug;
$$;

create function public.limit_posts() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'public_configs' and (select count(*) from public.public_configs where owner = new.owner and created_at > now() - interval '1 day') >= 5 then raise exception 'rate_limit'; end if;
  if tg_table_name = 'share_links' and (select count(*) from public.share_links where owner = new.owner and created_at > now() - interval '1 day') >= 20 then raise exception 'rate_limit'; end if;
  new.created_at := now();
  return new;
end $$;
create trigger limit_configs before insert on public.public_configs for each row execute function public.limit_posts();
create trigger limit_links before insert on public.share_links for each row execute function public.limit_posts();

create function public.hide_reported() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.public_configs set hidden = true where id = new.config and (select count(*) from public.reports where config = new.config) >= 5;
  return new;
end $$;
create trigger hide_after_reports after insert on public.reports for each row execute function public.hide_reported();

create function public.take_quota(p_day date, p_kind text, p_subject text, p_limit int) returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if p_limit <= 0 then return null; end if;
  insert into public.daily_usage as u (day, kind, subject, used) values (p_day, p_kind, p_subject, 1)
    on conflict (day, kind, subject) do update set used = u.used + 1 where u.used < p_limit returning used into n;
  return n;
end $$;
create function public.refund_quota(p_day date, p_kind text, p_subject text) returns void language sql security definer set search_path = '' as $$
  update public.daily_usage set used = greatest(0, used - 1) where day = p_day and kind = p_kind and subject = p_subject;
$$;
create function public.reserve_ai_spend(p_month text, p_usd numeric, p_budget numeric) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into public.ai_spend (month) values (p_month) on conflict do nothing;
  update public.ai_spend set usd = usd + p_usd where month = p_month and usd + p_usd <= p_budget;
  return found;
end $$;
create function public.settle_ai_spend(p_month text, p_delta numeric) returns void language sql security definer set search_path = '' as $$
  update public.ai_spend set usd = greatest(0, usd + p_delta) where month = p_month;
$$;
revoke execute on function public.take_quota, public.refund_quota, public.reserve_ai_spend, public.settle_ai_spend from public, anon, authenticated;
grant execute on function public.take_quota, public.refund_quota, public.reserve_ai_spend, public.settle_ai_spend to service_role;
revoke execute on function public.get_shared from public;
grant execute on function public.get_shared to anon, authenticated;
revoke all on public.daily_usage, public.ai_spend from anon, authenticated;
