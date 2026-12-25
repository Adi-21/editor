-- Waitlist for metasiti.com, and the team allowlist for the internal dashboard.
--
-- The landing page posts to the `waitlist` Edge Function, which calls
-- `join_waitlist` with the service role key. Visitors never touch these tables:
-- RLS is on, and the only policy lets signed-in team members read the waitlist.
--
-- Apply with the Supabase CLI (`supabase db push`) or by pasting this file into
-- the project's SQL editor. It is idempotent.

-- ── Tables ──────────────────────────────────────────────────────────────────

create table if not exists public.waitlist (
  id         bigint generated always as identity primary key,
  name       text not null check (char_length(name) between 1 and 120),
  email      text not null check (char_length(email) between 3 and 254 and email like '%_@_%'),
  -- As the visitor typed it: digits, spaces, + - . and brackets
  phone      text not null check (phone ~ '^[0-9 +().-]{7,20}$'),
  role       text check (role in ('Architect', 'Interior designer', 'Developer or builder', 'Homeowner', 'Other')),
  created_at timestamptz not null default now()
);

-- One entry per address, whatever its case
create unique index if not exists waitlist_email_key on public.waitlist (lower(email));
create index if not exists waitlist_created_idx on public.waitlist (created_at desc);

-- Rate limit: one row per attempt, keyed by a salted hash of the visitor's IP.
create table if not exists public.waitlist_attempts (
  ip_hash text not null,
  at      timestamptz not null default now()
);
create index if not exists waitlist_attempts_ip_at_idx on public.waitlist_attempts (ip_hash, at desc);

-- Emails allowed into the internal dashboard. Add a teammate with
-- `insert into public.team_members (email) values ('name@example.com');`
create table if not exists public.team_members (
  email    text primary key check (email = lower(email)),
  added_at timestamptz not null default now()
);

alter table public.waitlist enable row level security;
alter table public.waitlist_attempts enable row level security;
alter table public.team_members enable row level security;

-- ── Team access ─────────────────────────────────────────────────────────────

-- Security definer so the policy below can read team_members, which has no policies.
create or replace function public.is_team_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;

revoke execute on function public.is_team_member() from public, anon;
grant execute on function public.is_team_member() to authenticated;

drop policy if exists "Team members read the waitlist" on public.waitlist;
create policy "Team members read the waitlist"
  on public.waitlist for select
  to authenticated
  using ((select public.is_team_member()));

-- ── Joining ─────────────────────────────────────────────────────────────────

-- Returns 'joined', 'duplicate', 'invalid' or 'rate_limited'. Rate limit, attempt
-- log and insert happen in one transaction.
create or replace function public.join_waitlist(
  p_name text,
  p_email text,
  p_phone text,
  p_role text,
  p_ip_hash text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent integer;
begin
  select count(*) into recent
  from public.waitlist_attempts
  where ip_hash = p_ip_hash and at > now() - interval '1 hour';
  if recent >= 10 then
    return 'rate_limited';
  end if;

  insert into public.waitlist_attempts (ip_hash) values (p_ip_hash);
  -- Keep the attempt log small
  delete from public.waitlist_attempts where at < now() - interval '1 day';

  insert into public.waitlist (name, email, phone, role)
  values (btrim(p_name), btrim(p_email), btrim(p_phone), p_role)
  on conflict ((lower(email))) do nothing;
  if not found then
    return 'duplicate';
  end if;
  return 'joined';
exception
  when check_violation or not_null_violation then
    return 'invalid';
end
$$;

revoke execute on function public.join_waitlist(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.join_waitlist(text, text, text, text, text) to service_role;
