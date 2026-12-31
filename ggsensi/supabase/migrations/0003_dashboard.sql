-- One row per visitor and day, so the count is of people, not of page loads.
alter table public.daily_usage drop constraint daily_usage_kind_check;
alter table public.daily_usage add constraint daily_usage_kind_check check (kind in ('ai','ai_ip','generation','visit'));

-- Site figures and accounts, for moderators. E-mails leave the database already masked.
create function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare today date := ((now() at time zone 'utc') - interval '3 hours')::date;
begin
  if not public.is_moderator() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'accounts', (select count(*) from auth.users),
    'days', (select jsonb_agg(jsonb_build_object('day', d.day, 'guests', d.guests, 'members', d.members, 'generations', d.generations, 'ai', d.ai) order by d.day desc) from (
      select g.day::date as day,
        count(*) filter (where u.kind = 'visit' and u.subject like 'g:%') guests,
        count(*) filter (where u.kind = 'visit' and u.subject like 'u:%') members,
        coalesce(sum(u.used) filter (where u.kind = 'generation'), 0) generations,
        coalesce(sum(u.used) filter (where u.kind = 'ai'), 0) ai
      from generate_series(today - 6, today, interval '1 day') g(day) left join public.daily_usage u on u.day = g.day::date group by 1) d),
    'people', (select coalesce(jsonb_agg(to_jsonb(p) order by p.last_login desc nulls last), '[]'::jsonb) from (
      select a.id, pr.nickname,
        left(split_part(a.email, '@', 1), 2) || '***@' || split_part(a.email, '@', 2) as email,
        a.created_at as joined, a.last_sign_in_at as last_login,
        (select max(v.day) from public.daily_usage v where v.kind = 'visit' and v.subject = 'u:' || a.id::text) as last_visit,
        (select count(*) from public.public_configs c where c.owner = a.id) as posts
      from auth.users a left join public.profiles pr on pr.id = a.id
      order by a.last_sign_in_at desc nulls last limit 200) p));
end $$;
revoke execute on function public.admin_overview from public, anon;
grant execute on function public.admin_overview to authenticated;
