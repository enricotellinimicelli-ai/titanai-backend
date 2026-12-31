-- Moderators are added by hand in the SQL editor; nobody can add themselves from the site:
--   insert into public.moderators (id) select id from auth.users where email = '...';
create table public.moderators (id uuid primary key references auth.users (id) on delete cascade);
alter table public.moderators enable row level security;
revoke all on public.moderators from anon, authenticated;

-- A post a moderator approved is not hidden again by the same reports.
alter table public.public_configs add column reviewed boolean not null default false;
drop policy "own config insert" on public.public_configs;
create policy "own config insert" on public.public_configs for insert to authenticated with check (owner = (select auth.uid()) and not hidden and not reviewed);

create or replace function public.hide_reported() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.public_configs set hidden = true where id = new.config and not reviewed and (select count(*) from public.reports where config = new.config) >= 5;
  return new;
end $$;

create function public.is_moderator() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.moderators where id = auth.uid());
$$;
-- Shows how many reports of each kind, never who sent them.
create function public.moderation_queue() returns table (id uuid, title text, description text, nickname text, hidden boolean, reports jsonb, total int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_moderator() then raise exception 'forbidden'; end if;
  return query
    select c.id, c.title, c.description, p.nickname, c.hidden, jsonb_object_agg(r.reason, r.n), sum(r.n)::int
    from public.public_configs c join public.profiles p on p.id = c.owner
    join (select config, reason, count(*) n from public.reports group by 1, 2) r on r.config = c.id
    where c.hidden or not c.reviewed
    group by c.id, p.nickname order by c.hidden desc, sum(r.n) desc limit 100;
end $$;
create function public.moderate(p_config uuid, p_action text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_moderator() then raise exception 'forbidden'; end if;
  if p_action = 'approve' then update public.public_configs set hidden = false, reviewed = true where id = p_config;
  elsif p_action = 'hide' then update public.public_configs set hidden = true, reviewed = true where id = p_config;
  elsif p_action = 'delete' then delete from public.public_configs where id = p_config;
  else raise exception 'invalid'; end if;
end $$;
revoke execute on function public.is_moderator, public.moderation_queue, public.moderate from public, anon;
grant execute on function public.is_moderator, public.moderation_queue, public.moderate to authenticated;
