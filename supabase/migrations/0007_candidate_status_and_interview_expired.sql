-- Part 1: Add new candidate_status enum values only.
-- PostgreSQL requires new enum values to be committed before use; data migration is in 0008.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.candidate_status'::regtype AND enumlabel = 'Screening') THEN
    ALTER TYPE public.candidate_status ADD VALUE 'Screening';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.candidate_status'::regtype AND enumlabel = 'Shortlisted') THEN
    ALTER TYPE public.candidate_status ADD VALUE 'Shortlisted';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.candidate_status'::regtype AND enumlabel = 'Hired') THEN
    ALTER TYPE public.candidate_status ADD VALUE 'Hired';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.candidate_status'::regtype AND enumlabel = 'Rejected') THEN
    ALTER TYPE public.candidate_status ADD VALUE 'Rejected';
  END IF;
END
$$;
