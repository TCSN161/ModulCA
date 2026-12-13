-- Migration 022: funnel counters (session 6.05, 2026-12-12).
--
-- Safe to run twice. Apply in Supabase → SQL Editor (MAIN, after Costin's OK). NOT applied by the session that wrote it.
-- Before it is applied the site works the same; /admin/analytics shows "no data" for the two steps below.
--
-- One number per day and event. No user, no IP, no session, no page: nothing here is personal data.
-- Only the two steps that leave no other trace are counted (visit, permit route checked), and only after
-- the visitor accepted analytics. The other funnel steps are counted from the tables that already exist.

create table if not exists public.funnel_daily (
  day    date    not null,                       -- calendar day in Romania
  event  text    not null check (event in ('visit', 'permit_checked')),
  count  integer not null default 0 check (count >= 0),
  primary key (day, event)
);

comment on table public.funnel_daily is 'Anonymous daily funnel counters (6.05). Written only by track_funnel() through /api/funnel.';

alter table public.funnel_daily enable row level security;
-- No policies: browsers see nothing; the service role bypasses RLS.
revoke all on table public.funnel_daily from anon, authenticated;
grant all on table public.funnel_daily to service_role;

create or replace function public.track_funnel(p_event text)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.funnel_daily as f (day, event, count)
  values ((now() at time zone 'Europe/Bucharest')::date, p_event, 1)
  on conflict (day, event) do update set count = f.count + 1;
$$;

revoke all on function public.track_funnel(text) from public, anon, authenticated;
grant execute on function public.track_funnel(text) to service_role;

-- Checks after applying (expected: RLS on, 0 policies, only service_role may execute):
--   select relrowsecurity from pg_class where relname = 'funnel_daily';
--   select count(*) from pg_policies where tablename = 'funnel_daily';
--   select has_function_privilege('anon', 'public.track_funnel(text)', 'execute'),
--          has_function_privilege('service_role', 'public.track_funnel(text)', 'execute');
