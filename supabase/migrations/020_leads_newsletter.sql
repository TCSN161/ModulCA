-- Migration 020: leads (contact, quote, feedback) + newsletter list (session 6.05, 2026-12-12).
--
-- Safe to run twice. Apply in Supabase → SQL Editor (MAIN, after Costin's OK). NOT applied by the session that wrote it.
-- Before it is applied the forms still work: every message goes to the contact@ inbox by email only.
--
-- 1. leads: one row per message. Personal data (name, email, phone, message): kept at most 12 months;
--    /api/leads deletes older rows each time a new one is stored. Removed with the account (user_id cascade).
-- 2. newsletter_subscribers: double opt-in. 'pending' until the link in the email is used; a pending row is
--    deleted after 30 days, an unsubscribe deletes the row.
-- 3. usage_quota_counters.kind also accepts 'lead' (rate limit of the public forms, hashed IP, same RPC as 012).
--
-- Browsers can neither read nor write these tables: RLS on, no policies, grants revoked. Only the service role.

create table if not exists public.leads (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  kind            text not null check (kind in ('contact', 'quote', 'consultation', 'feedback')),
  status          text not null default 'new' check (status in ('new', 'contacted', 'qualified', 'won', 'closed')),
  locale          text not null default 'ro' check (locale in ('ro', 'en', 'nl')),
  name            text check (char_length(name) <= 120),
  email           text check (char_length(email) <= 254),
  phone           text check (char_length(phone) <= 40),
  topic           text check (char_length(topic) <= 40),
  message         text check (char_length(message) <= 4000),
  page            text check (char_length(page) <= 300),
  project_id      text check (char_length(project_id) <= 64), -- text: "demo" and local projects have no uuid
  project_summary jsonb,
  user_id         uuid references auth.users(id) on delete cascade
);

comment on table public.leads is
  'Contact, quote and feedback messages (6.05). Personal data: kept at most 12 months. project_summary comes from the browser (not verified).';

create index if not exists leads_created_idx on public.leads(created_at);
create index if not exists leads_user_idx on public.leads(user_id) where user_id is not null;

create table if not exists public.newsletter_subscribers (
  id                uuid primary key default gen_random_uuid(),
  email             text not null unique check (email = lower(btrim(email)) and char_length(email) <= 254),
  status            text not null default 'pending' check (status in ('pending', 'confirmed')),
  locale            text not null default 'ro' check (locale in ('ro', 'en', 'nl')),
  source            text,
  consent_version   text not null,
  consent_at        timestamptz not null default now(),
  confirm_token     uuid not null unique default gen_random_uuid(),
  confirm_sent_at   timestamptz,
  confirmed_at      timestamptz,
  unsubscribe_token uuid not null unique default gen_random_uuid(),
  created_at        timestamptz not null default now()
);

comment on table public.newsletter_subscribers is
  'Email list with double opt-in (6.05). Write only to status = confirmed; every email must link /newsletter/unsubscribe#<unsubscribe_token>.';

create index if not exists newsletter_pending_idx
  on public.newsletter_subscribers(consent_at) where status = 'pending';

alter table public.leads enable row level security;
alter table public.newsletter_subscribers enable row level security;
revoke all on table public.leads, public.newsletter_subscribers from anon, authenticated;
grant all on table public.leads, public.newsletter_subscribers to service_role;

alter table public.usage_quota_counters drop constraint if exists usage_quota_counters_kind_check;
alter table public.usage_quota_counters add constraint usage_quota_counters_kind_check
  check (kind in ('render', 'ai_call', 'lead'));

-- Checks after applying (expected: 2 tables with RLS on, 0 policies, the new constraint):
--   select relname, relrowsecurity from pg_class where relname in ('leads', 'newsletter_subscribers');
--   select count(*) from pg_policies where tablename in ('leads', 'newsletter_subscribers');
--   select pg_get_constraintdef(oid) from pg_constraint where conname = 'usage_quota_counters_kind_check';
