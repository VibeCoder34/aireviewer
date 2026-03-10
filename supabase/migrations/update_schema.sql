-- Additional schema updates and storage policies to support
-- public interview gateway onboarding and session tracking.

create extension if not exists pgcrypto;

-- 1) Ensure we have an interview_status enum for better tracking.
do $$
begin
  if not exists (select 1 from pg_type where typname = 'interview_status') then
    create type public.interview_status as enum ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED');
  end if;
end
$$;

-- 2) Add optional session tracking fields on interviews.
alter table public.interviews
  add column if not exists status public.interview_status not null default 'IN_PROGRESS',
  add column if not exists recording_url text,
  add column if not exists ended_at timestamptz,
  add column if not exists client_session_id text;

-- 3) Ensure resumes and recordings storage buckets exist.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resumes',
  'resumes',
  false,
  10485760,
  array['application/pdf']
)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'recordings',
  'recordings',
  false,
  524288000,
  array['video/webm', 'video/mp4']
)
on conflict (id) do nothing;

-- 4) Minimal RLS policies: service role can always bypass RLS, but these
-- make it easier to inspect uploads from authenticated recruiters.

drop policy if exists "resumes_org_users_read" on storage.objects;
create policy "resumes_org_users_read"
on storage.objects
for select
to authenticated
using (bucket_id = 'resumes');

drop policy if exists "recordings_org_users_read" on storage.objects;
create policy "recordings_org_users_read"
on storage.objects
for select
to authenticated
using (bucket_id = 'recordings');

