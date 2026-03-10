-- Add department column to public.jobs for Jobs dashboard UI
alter table public.jobs
add column if not exists department text;

