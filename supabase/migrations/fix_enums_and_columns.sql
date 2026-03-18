-- Migration: Fix enum values and add indexes for performance
-- This migration resolves the 'ACTIVE' vs 'Live' inconsistency and adds performance indexes

-- ============================================================
-- STEP 1: Update job_status enum values
-- The codebase uses 'Live', 'Draft', 'Archived' but DB has 'DRAFT', 'ACTIVE', 'CLOSED'
-- We'll migrate to match the codebase convention
-- ============================================================

-- First, add the new enum values if they don't exist
DO $$
BEGIN
  -- Add 'Live' if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum 
    WHERE enumtypid = 'public.job_status'::regtype 
    AND enumlabel = 'Live'
  ) THEN
    ALTER TYPE public.job_status ADD VALUE IF NOT EXISTS 'Live';
  END IF;

  -- Add 'Draft' if it doesn't exist (might already exist as 'DRAFT')
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum 
    WHERE enumtypid = 'public.job_status'::regtype 
    AND enumlabel = 'Draft'
  ) THEN
    ALTER TYPE public.job_status ADD VALUE IF NOT EXISTS 'Draft';
  END IF;

  -- Add 'Archived' if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum 
    WHERE enumtypid = 'public.job_status'::regtype 
    AND enumlabel = 'Archived'
  ) THEN
    ALTER TYPE public.job_status ADD VALUE IF NOT EXISTS 'Archived';
  END IF;
EXCEPTION
  WHEN duplicate_object THEN
    -- Enum values already exist, continue
    NULL;
END
$$;

-- Update existing records to use the new enum values
UPDATE public.jobs SET status = 'Live' WHERE status = 'ACTIVE';
UPDATE public.jobs SET status = 'Draft' WHERE status = 'DRAFT';
UPDATE public.jobs SET status = 'Archived' WHERE status = 'CLOSED';

-- ============================================================
-- STEP 2: Add missing columns to tables
-- ============================================================

-- Add org_id to interviews if it doesn't exist
ALTER TABLE public.interviews 
ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE;

-- Add status column to interviews if it doesn't exist (as text for flexibility)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'interviews' 
    AND column_name = 'status'
  ) THEN
    ALTER TABLE public.interviews ADD COLUMN status text NOT NULL DEFAULT 'PENDING';
  END IF;
END
$$;

-- Add ended_at to interviews
ALTER TABLE public.interviews 
ADD COLUMN IF NOT EXISTS ended_at timestamptz;

-- Add recording_url to interviews
ALTER TABLE public.interviews 
ADD COLUMN IF NOT EXISTS recording_url text;

-- Add analyzed_at to interviews
ALTER TABLE public.interviews 
ADD COLUMN IF NOT EXISTS analyzed_at timestamptz;

-- Add analysis column (jsonb) to interviews
ALTER TABLE public.interviews 
ADD COLUMN IF NOT EXISTS analysis jsonb;

-- Add org_id to candidates if it doesn't exist
ALTER TABLE public.candidates 
ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE;

-- Add sentiment to candidates
ALTER TABLE public.candidates 
ADD COLUMN IF NOT EXISTS sentiment text DEFAULT 'Confident';

-- Add source to candidates
ALTER TABLE public.candidates 
ADD COLUMN IF NOT EXISTS source text DEFAULT 'Magic Link';

-- Add missing columns to jobs
ALTER TABLE public.jobs 
ADD COLUMN IF NOT EXISTS seniority_focus text DEFAULT 'Professional';

ALTER TABLE public.jobs 
ADD COLUMN IF NOT EXISTS persona text DEFAULT 'Professional';

ALTER TABLE public.jobs 
ADD COLUMN IF NOT EXISTS skills text[] DEFAULT '{}';

ALTER TABLE public.jobs 
ADD COLUMN IF NOT EXISTS department text DEFAULT 'General';

ALTER TABLE public.jobs 
ADD COLUMN IF NOT EXISTS must_ask_questions text[] DEFAULT '{}';

-- Add settings column to organizations
ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS settings jsonb DEFAULT '{}'::jsonb;

-- ============================================================
-- STEP 3: Create performance indexes
-- ============================================================

-- Index on interviews.org_id for multi-tenant queries
CREATE INDEX IF NOT EXISTS idx_interviews_org_id 
ON public.interviews(org_id);

-- Index on interviews.status for filtering
CREATE INDEX IF NOT EXISTS idx_interviews_status 
ON public.interviews(status);

-- Index on jobs.magic_link_token for fast lookup (explicit index for performance)
CREATE INDEX IF NOT EXISTS idx_jobs_magic_link_token 
ON public.jobs(magic_link_token);

-- Index on jobs.status for filtering
CREATE INDEX IF NOT EXISTS idx_jobs_status 
ON public.jobs(status);

-- Composite index for common candidate queries
CREATE INDEX IF NOT EXISTS idx_candidates_org_id_status 
ON public.candidates(org_id, status);

-- Index on interviews for candidate lookup with status
CREATE INDEX IF NOT EXISTS idx_interviews_candidate_status 
ON public.interviews(candidate_id, status);

-- ============================================================
-- STEP 4: Update RLS policies for new org_id columns
-- ============================================================

-- Update interviews RLS to also check org_id directly
DROP POLICY IF EXISTS "interviews_select_by_org" ON public.interviews;
CREATE POLICY "interviews_select_by_org"
ON public.interviews
FOR SELECT
TO authenticated
USING (
  org_id = public.current_org_id()
  OR EXISTS (
    SELECT 1
    FROM public.candidates c
    JOIN public.jobs j ON j.id = c.job_id
    WHERE c.id = interviews.candidate_id
      AND j.org_id = public.current_org_id()
  )
);

DROP POLICY IF EXISTS "interviews_write_by_org" ON public.interviews;
CREATE POLICY "interviews_write_by_org"
ON public.interviews
FOR ALL
TO authenticated
USING (
  org_id = public.current_org_id()
  OR EXISTS (
    SELECT 1
    FROM public.candidates c
    JOIN public.jobs j ON j.id = c.job_id
    WHERE c.id = interviews.candidate_id
      AND j.org_id = public.current_org_id()
  )
)
WITH CHECK (
  org_id = public.current_org_id()
  OR EXISTS (
    SELECT 1
    FROM public.candidates c
    JOIN public.jobs j ON j.id = c.job_id
    WHERE c.id = interviews.candidate_id
      AND j.org_id = public.current_org_id()
  )
);

-- Candidates RLS update for org_id
DROP POLICY IF EXISTS "candidates_select_by_org" ON public.candidates;
CREATE POLICY "candidates_select_by_org"
ON public.candidates
FOR SELECT
TO authenticated
USING (
  org_id = public.current_org_id()
  OR EXISTS (
    SELECT 1
    FROM public.jobs j
    WHERE j.id = candidates.job_id
      AND j.org_id = public.current_org_id()
  )
);

DROP POLICY IF EXISTS "candidates_write_by_org" ON public.candidates;
CREATE POLICY "candidates_write_by_org"
ON public.candidates
FOR ALL
TO authenticated
USING (
  org_id = public.current_org_id()
  OR EXISTS (
    SELECT 1
    FROM public.jobs j
    WHERE j.id = candidates.job_id
      AND j.org_id = public.current_org_id()
  )
)
WITH CHECK (
  org_id = public.current_org_id()
  OR EXISTS (
    SELECT 1
    FROM public.jobs j
    WHERE j.id = candidates.job_id
      AND j.org_id = public.current_org_id()
  )
);

-- ============================================================
-- STEP 5: Create recordings storage bucket if not exists
-- ============================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'recordings',
  'recordings',
  false,
  104857600, -- 100MB
  array['video/webm', 'video/mp4', 'audio/webm', 'audio/mp4']
)
ON CONFLICT (id) DO NOTHING;

-- RLS for recordings bucket
DROP POLICY IF EXISTS "recordings_select_own_org" ON storage.objects;
CREATE POLICY "recordings_select_own_org"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'recordings'
  AND EXISTS (
    SELECT 1 FROM public.interviews i
    WHERE i.recording_url LIKE '%' || storage.objects.name || '%'
      AND i.org_id = public.current_org_id()
  )
);

-- ============================================================
-- STEP 6: Backfill org_id for existing interviews
-- ============================================================

-- Update interviews to have org_id based on candidate -> job -> org relationship
UPDATE public.interviews i
SET org_id = (
  SELECT j.org_id
  FROM public.candidates c
  JOIN public.jobs j ON j.id = c.job_id
  WHERE c.id = i.candidate_id
)
WHERE i.org_id IS NULL;

-- Update candidates to have org_id based on job relationship
UPDATE public.candidates c
SET org_id = (
  SELECT j.org_id
  FROM public.jobs j
  WHERE j.id = c.job_id
)
WHERE c.org_id IS NULL;

-- ============================================================
-- MIGRATION COMPLETE
-- ============================================================
