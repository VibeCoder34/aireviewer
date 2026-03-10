-- Supabase migration for AIHR onboarding and core HR entities.
-- Execute this in your Supabase SQL editor or migration runner.

create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'plan_type') then
    create type public.plan_type as enum ('FREE', 'PRO', 'ENTERPRISE');
  end if;

  if not exists (select 1 from pg_type where typname = 'job_status') then
    create type public.job_status as enum ('DRAFT', 'ACTIVE', 'CLOSED');
  end if;

  if not exists (select 1 from pg_type where typname = 'candidate_status') then
    create type public.candidate_status as enum ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED');
  end if;

  if not exists (select 1 from pg_type where typname = 'org_role') then
    create type public.org_role as enum ('ADMIN', 'RECRUITER');
  end if;
end
$$;

create or replace function public.generate_magic_link_token()
returns text
language sql
as $$
  select lower(encode(gen_random_bytes(16), 'hex'));
$$;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  logo_url text,
  plan public.plan_type not null default 'FREE',
  onboarding_step integer not null default 1,
  is_onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organizations_onboarding_step_check check (onboarding_step between 1 and 3)
);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  org_id uuid not null references public.organizations (id) on delete cascade,
  full_name text,
  role public.org_role not null default 'RECRUITER',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  title text not null,
  description text not null,
  ai_instructions text,
  status public.job_status not null default 'DRAFT',
  magic_link_token text not null unique default public.generate_magic_link_token(),
  created_at timestamptz not null default now()
);

create table if not exists public.candidates (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  full_name text not null,
  email text not null,
  resume_url text,
  resume_text text,
  status public.candidate_status not null default 'PENDING',
  created_at timestamptz not null default now()
);

create table if not exists public.interviews (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.candidates (id) on delete cascade,
  transcript jsonb not null default '[]'::jsonb,
  overall_score integer,
  ai_analysis jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint interviews_overall_score_check check (overall_score is null or (overall_score between 0 and 100))
);

create table if not exists public.onboarding_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  invited_by uuid references auth.users (id) on delete cascade,
  email text not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, email)
);

alter table public.onboarding_invites alter column invited_by drop not null;
alter table public.onboarding_invites add column if not exists accepted_at timestamptz;

create index if not exists idx_profiles_org_id on public.profiles (org_id);
create index if not exists idx_jobs_org_id on public.jobs (org_id);
create index if not exists idx_candidates_job_id on public.candidates (job_id);
create index if not exists idx_candidates_email on public.candidates (email);
create index if not exists idx_interviews_candidate_id on public.interviews (candidate_id);
create index if not exists idx_onboarding_invites_org_id on public.onboarding_invites (org_id);
create index if not exists idx_onboarding_invites_email on public.onboarding_invites (lower(email));

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_organizations_updated_at on public.organizations;
create trigger trg_organizations_updated_at
before update on public.organizations
for each row execute function public.set_updated_at();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create or replace function public.current_org_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.org_id
  from public.profiles p
  where p.id = auth.uid()
  limit 1;
$$;

grant execute on function public.current_org_id() to authenticated;

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.candidates enable row level security;
alter table public.interviews enable row level security;
alter table public.onboarding_invites enable row level security;

drop policy if exists "organizations_select_own" on public.organizations;
create policy "organizations_select_own"
on public.organizations
for select
to authenticated
using (id = public.current_org_id());

drop policy if exists "organizations_update_own" on public.organizations;
create policy "organizations_update_own"
on public.organizations
for update
to authenticated
using (id = public.current_org_id())
with check (id = public.current_org_id());

drop policy if exists "profiles_select_own_org" on public.profiles;
create policy "profiles_select_own_org"
on public.profiles
for select
to authenticated
using (org_id = public.current_org_id());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
on public.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid() and org_id = public.current_org_id());

drop policy if exists "jobs_select_own_org" on public.jobs;
create policy "jobs_select_own_org"
on public.jobs
for select
to authenticated
using (org_id = public.current_org_id());

drop policy if exists "jobs_write_own_org" on public.jobs;
create policy "jobs_write_own_org"
on public.jobs
for all
to authenticated
using (org_id = public.current_org_id())
with check (org_id = public.current_org_id());

drop policy if exists "candidates_select_own_org" on public.candidates;
create policy "candidates_select_own_org"
on public.candidates
for select
to authenticated
using (
  exists (
    select 1
    from public.jobs j
    where j.id = candidates.job_id
      and j.org_id = public.current_org_id()
  )
);

drop policy if exists "candidates_write_own_org" on public.candidates;
create policy "candidates_write_own_org"
on public.candidates
for all
to authenticated
using (
  exists (
    select 1
    from public.jobs j
    where j.id = candidates.job_id
      and j.org_id = public.current_org_id()
  )
)
with check (
  exists (
    select 1
    from public.jobs j
    where j.id = candidates.job_id
      and j.org_id = public.current_org_id()
  )
);

drop policy if exists "interviews_select_own_org" on public.interviews;
create policy "interviews_select_own_org"
on public.interviews
for select
to authenticated
using (
  exists (
    select 1
    from public.candidates c
    join public.jobs j on j.id = c.job_id
    where c.id = interviews.candidate_id
      and j.org_id = public.current_org_id()
  )
);

drop policy if exists "interviews_write_own_org" on public.interviews;
create policy "interviews_write_own_org"
on public.interviews
for all
to authenticated
using (
  exists (
    select 1
    from public.candidates c
    join public.jobs j on j.id = c.job_id
    where c.id = interviews.candidate_id
      and j.org_id = public.current_org_id()
  )
)
with check (
  exists (
    select 1
    from public.candidates c
    join public.jobs j on j.id = c.job_id
    where c.id = interviews.candidate_id
      and j.org_id = public.current_org_id()
  )
);

drop policy if exists "invites_select_own_org" on public.onboarding_invites;
create policy "invites_select_own_org"
on public.onboarding_invites
for select
to authenticated
using (org_id = public.current_org_id());

drop policy if exists "invites_write_own_org" on public.onboarding_invites;
create policy "invites_write_own_org"
on public.onboarding_invites
for all
to authenticated
using (org_id = public.current_org_id())
with check (org_id = public.current_org_id());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'logos',
  'logos',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do nothing;

drop policy if exists "logos_public_read" on storage.objects;
create policy "logos_public_read"
on storage.objects
for select
to public
using (bucket_id = 'logos');

drop policy if exists "logos_upload_own_folder" on storage.objects;
create policy "logos_upload_own_folder"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'logos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "logos_upload_applications_anon" on storage.objects;
create policy "logos_upload_applications_anon"
on storage.objects
for insert
to anon
with check (
  bucket_id = 'logos'
  and (storage.foldername(name))[1] = 'applications'
);

drop policy if exists "logos_update_own_folder" on storage.objects;
create policy "logos_update_own_folder"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'logos'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'logos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "logos_delete_own_folder" on storage.objects;
create policy "logos_delete_own_folder"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'logos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create or replace function public.complete_onboarding(
  p_company_name text,
  p_company_slug text,
  p_logo_url text,
  p_team_emails text[] default '{}'::text[]
)
returns table (
  organization_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
begin
  if trim(coalesce(p_company_name, '')) = '' then
    raise exception 'Company name is required';
  end if;

  if trim(coalesce(p_company_slug, '')) = '' then
    raise exception 'Company slug is required';
  end if;

  insert into public.organizations (name, slug, logo_url, plan, onboarding_step, is_onboarded)
  values (trim(p_company_name), lower(trim(p_company_slug)), p_logo_url, 'FREE', 3, false)
  returning id into v_org_id;

  insert into public.onboarding_invites (org_id, invited_by, email)
  select
    v_org_id,
    null,
    lower(trim(raw_email))
  from unnest(coalesce(p_team_emails, '{}'::text[])) as raw_email
  where trim(raw_email) <> ''
  on conflict (org_id, email) do nothing;

  return query
  select v_org_id;
end;
$$;

grant execute on function public.complete_onboarding(text, text, text, text[]) to anon, authenticated;

create or replace function public.is_email_invited(p_email text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.onboarding_invites oi
    join public.organizations o on o.id = oi.org_id
    where lower(oi.email) = lower(trim(p_email))
      and o.is_onboarded = true
      and oi.accepted_at is null
  );
$$;

grant execute on function public.is_email_invited(text) to anon, authenticated;

create or replace function public.link_profile_from_invite(p_full_name text default null)
returns table (
  organization_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_email text;
  v_org_id uuid;
  v_invite_id uuid;
  v_display_name text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select p.org_id into v_org_id
  from public.profiles p
  where p.id = v_user_id
  limit 1;

  if v_org_id is not null then
    return query select v_org_id;
    return;
  end if;

  v_email := lower(coalesce(auth.jwt() ->> 'email', ''));
  if v_email = '' then
    raise exception 'Email is missing on auth token';
  end if;

  select oi.id, oi.org_id
  into v_invite_id, v_org_id
  from public.onboarding_invites oi
  join public.organizations o on o.id = oi.org_id
  where lower(oi.email) = v_email
    and o.is_onboarded = true
  order by oi.created_at desc
  limit 1;

  if v_org_id is null then
    raise exception 'No approved invite found for this email';
  end if;

  v_display_name := coalesce(
    nullif(trim(p_full_name), ''),
    nullif(auth.jwt() ->> 'full_name', ''),
    nullif(auth.jwt() ->> 'name', ''),
    v_email
  );

  insert into public.profiles (id, org_id, full_name, role)
  values (v_user_id, v_org_id, v_display_name, 'RECRUITER')
  on conflict (id) do update
  set
    org_id = excluded.org_id,
    full_name = excluded.full_name,
    role = excluded.role;

  update public.onboarding_invites
  set accepted_at = now()
  where id = v_invite_id
    and accepted_at is null;

  return query select v_org_id;
end;
$$;

grant execute on function public.link_profile_from_invite(text) to authenticated;
