-- Sales-led / White-glove B2B baseline schema
-- Run this once in Supabase SQL Editor.

create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'plan_type') then
    create type public.plan_type as enum ('FREE', 'PRO', 'ENTERPRISE');
  end if;

  if not exists (select 1 from pg_type where typname = 'org_role') then
    create type public.org_role as enum ('ADMIN', 'RECRUITER');
  end if;

  if not exists (select 1 from pg_type where typname = 'job_status') then
    create type public.job_status as enum ('DRAFT', 'ACTIVE', 'CLOSED');
  end if;

  if not exists (select 1 from pg_type where typname = 'candidate_status') then
    create type public.candidate_status as enum ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED');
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
  is_onboarded boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  full_name text,
  role public.org_role not null default 'RECRUITER',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  description text not null,
  status public.job_status not null default 'ACTIVE',
  magic_link_token text not null unique default public.generate_magic_link_token(),
  created_at timestamptz not null default now()
);

create table if not exists public.candidates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  full_name text not null,
  email text not null,
  resume_url text,
  resume_text text,
  status public.candidate_status not null default 'PENDING',
  created_at timestamptz not null default now()
);

create table if not exists public.interviews (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  candidate_id uuid not null references public.candidates(id) on delete cascade,
  transcript jsonb not null default '[]'::jsonb,
  overall_score integer,
  ai_analysis jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint interviews_overall_score_check check (overall_score is null or (overall_score between 0 and 100))
);

-- Compatibility patch for existing projects where candidates/interviews
-- were created earlier without org_id columns.
alter table public.organizations
  alter column is_onboarded set default true;

alter table public.candidates
  add column if not exists org_id uuid;

alter table public.interviews
  add column if not exists org_id uuid;

alter table public.jobs
  add column if not exists magic_link_token text;

alter table public.jobs
  alter column magic_link_token set default public.generate_magic_link_token();

update public.jobs
set magic_link_token = public.generate_magic_link_token()
where magic_link_token is null;

update public.candidates c
set org_id = j.org_id
from public.jobs j
where c.job_id = j.id
  and c.org_id is null;

update public.interviews i
set org_id = c.org_id
from public.candidates c
where i.candidate_id = c.id
  and i.org_id is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'candidates_org_id_fkey'
      and conrelid = 'public.candidates'::regclass
  ) then
    alter table public.candidates
      add constraint candidates_org_id_fkey
      foreign key (org_id) references public.organizations(id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'interviews_org_id_fkey'
      and conrelid = 'public.interviews'::regclass
  ) then
    alter table public.interviews
      add constraint interviews_org_id_fkey
      foreign key (org_id) references public.organizations(id) on delete cascade;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'jobs_magic_link_token_key'
      and conrelid = 'public.jobs'::regclass
  ) then
    alter table public.jobs
      add constraint jobs_magic_link_token_key unique (magic_link_token);
  end if;
end
$$;

create index if not exists idx_profiles_org_id on public.profiles(org_id);
create index if not exists idx_jobs_org_id on public.jobs(org_id);
create index if not exists idx_jobs_magic_link_token on public.jobs(magic_link_token);
create index if not exists idx_candidates_org_id on public.candidates(org_id);
create index if not exists idx_candidates_job_id on public.candidates(job_id);
create index if not exists idx_interviews_org_id on public.interviews(org_id);
create index if not exists idx_interviews_candidate_id on public.interviews(candidate_id);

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

drop policy if exists "organizations_read_own_org" on public.organizations;
create policy "organizations_read_own_org"
on public.organizations
for select
to authenticated
using (id = public.current_org_id());

drop policy if exists "profiles_read_own_org" on public.profiles;
create policy "profiles_read_own_org"
on public.profiles
for select
to authenticated
using (org_id = public.current_org_id());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
on public.profiles
for update
to authenticated
using (id = auth.uid() and org_id = public.current_org_id())
with check (id = auth.uid() and org_id = public.current_org_id());

drop policy if exists "jobs_rw_own_org" on public.jobs;
create policy "jobs_rw_own_org"
on public.jobs
for all
to authenticated
using (org_id = public.current_org_id())
with check (org_id = public.current_org_id());

drop policy if exists "candidates_rw_own_org" on public.candidates;
create policy "candidates_rw_own_org"
on public.candidates
for all
to authenticated
using (org_id = public.current_org_id())
with check (org_id = public.current_org_id());

drop policy if exists "interviews_rw_own_org" on public.interviews;
create policy "interviews_rw_own_org"
on public.interviews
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

drop policy if exists "logos_upload_org_users" on storage.objects;
create policy "logos_upload_org_users"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'logos');
