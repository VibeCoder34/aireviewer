-- RLS hardening and soft delete standardization
-- This migration assumes the core schema and current_org_id() already exist.

-- 1) Add deleted_at columns (soft delete) where needed
ALTER TABLE public.organizations
ADD COLUMN IF NOT EXISTS deleted_at timestamptz DEFAULT NULL;

ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS deleted_at timestamptz DEFAULT NULL;

ALTER TABLE public.candidates
ADD COLUMN IF NOT EXISTS deleted_at timestamptz DEFAULT NULL;

ALTER TABLE public.interviews
ADD COLUMN IF NOT EXISTS deleted_at timestamptz DEFAULT NULL;

-- Helpful partial indexes for active rows
CREATE INDEX IF NOT EXISTS idx_organizations_deleted_at
ON public.organizations (deleted_at)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_jobs_deleted_at
ON public.jobs (deleted_at)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_candidates_deleted_at_rls
ON public.candidates (deleted_at)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_interviews_deleted_at
ON public.interviews (deleted_at)
WHERE deleted_at IS NULL;

-- 2) Ensure RLS is enabled on main tables (idempotent)
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interviews ENABLE ROW LEVEL SECURITY;

-- 3) Organization isolation & soft-delete aware policies

-- Organizations: only see your own active org
DROP POLICY IF EXISTS "organizations_select_own" ON public.organizations;
DROP POLICY IF EXISTS "organizations_read_own_org" ON public.organizations;
DROP POLICY IF EXISTS "organizations_select_active_own" ON public.organizations;

CREATE POLICY "organizations_select_active_own"
ON public.organizations
FOR SELECT
TO authenticated
USING (
  id = public.current_org_id()
  AND deleted_at IS NULL
);

DROP POLICY IF EXISTS "organizations_update_own" ON public.organizations;

CREATE POLICY "organizations_update_own"
ON public.organizations
FOR UPDATE
TO authenticated
USING (id = public.current_org_id() AND deleted_at IS NULL)
WITH CHECK (id = public.current_org_id());

-- Jobs: all operations restricted to user's org; SELECT ignores soft-deleted jobs
DROP POLICY IF EXISTS "jobs_rw_own_org" ON public.jobs;
DROP POLICY IF EXISTS "jobs_select_own_org" ON public.jobs;
DROP POLICY IF EXISTS "jobs_write_own_org" ON public.jobs;
DROP POLICY IF EXISTS "jobs_all_own_org_active" ON public.jobs;

CREATE POLICY "jobs_all_own_org_active"
ON public.jobs
FOR ALL
TO authenticated
USING (
  org_id = public.current_org_id()
  AND deleted_at IS NULL
)
WITH CHECK (
  org_id = public.current_org_id()
);

-- Candidates: must belong to a job in the caller's org; SELECT ignores soft-deleted rows
DROP POLICY IF EXISTS "candidates_rw_own_org" ON public.candidates;
DROP POLICY IF EXISTS "candidates_select_own_org" ON public.candidates;
DROP POLICY IF EXISTS "candidates_write_own_org" ON public.candidates;
DROP POLICY IF EXISTS "candidates_select_by_org" ON public.candidates;
DROP POLICY IF EXISTS "candidates_write_by_org" ON public.candidates;
DROP POLICY IF EXISTS "candidates_all_by_job_org_active" ON public.candidates;

CREATE POLICY "candidates_all_by_job_org_active"
ON public.candidates
FOR ALL
TO authenticated
USING (
  deleted_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM public.jobs j
    WHERE j.id = public.candidates.job_id
      AND j.org_id = public.current_org_id()
      AND j.deleted_at IS NULL
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.jobs j
    WHERE j.id = public.candidates.job_id
      AND j.org_id = public.current_org_id()
  )
);

-- Interviews: must be for a candidate whose job is in caller's org; SELECT ignores soft-deleted interviews
DROP POLICY IF EXISTS "interviews_rw_own_org" ON public.interviews;
DROP POLICY IF EXISTS "interviews_select_own_org" ON public.interviews;
DROP POLICY IF EXISTS "interviews_write_own_org" ON public.interviews;
DROP POLICY IF EXISTS "interviews_select_by_org" ON public.interviews;
DROP POLICY IF EXISTS "interviews_write_by_org" ON public.interviews;
DROP POLICY IF EXISTS "interviews_all_by_job_org_active" ON public.interviews;

CREATE POLICY "interviews_all_by_job_org_active"
ON public.interviews
FOR ALL
TO authenticated
USING (
  deleted_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM public.candidates c
    JOIN public.jobs j ON j.id = c.job_id
    WHERE c.id = public.interviews.candidate_id
      AND j.org_id = public.current_org_id()
      AND c.deleted_at IS NULL AND public.interviews.deleted_at IS NULL
      AND j.deleted_at IS NULL
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.candidates c
    JOIN public.jobs j ON j.id = c.job_id
    WHERE c.id = public.interviews.candidate_id
      AND j.org_id = public.current_org_id()
  )
);

-- Profiles: add trigger-based guard so non-admins cannot change their own org_id or role
CREATE OR REPLACE FUNCTION public.enforce_profile_org_role_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY definer
SET search_path = public
AS $$
DECLARE
  v_is_admin boolean;
BEGIN
  -- Only enforce for updates to the current user's own profile
  IF TG_OP = 'UPDATE' AND NEW.id = auth.uid() THEN
    SELECT (role = 'ADMIN') INTO v_is_admin
    FROM public.profiles
    WHERE id = auth.uid();

    IF coalesce(v_is_admin, false) = false THEN
      IF NEW.org_id IS DISTINCT FROM OLD.org_id
         OR NEW.role IS DISTINCT FROM OLD.role THEN
        RAISE EXCEPTION 'Only ADMIN users can change organization or role';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_org_role_guard ON public.profiles;

CREATE TRIGGER trg_profiles_org_role_guard
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.enforce_profile_org_role_immutability();

