-- ATS Pipeline (Part 1/2): Add new enum values only.
-- PostgreSQL requires new enum values to be committed before use; data migration is in 0010.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.candidate_status'::regtype AND enumlabel = 'Applied') THEN
    ALTER TYPE public.candidate_status ADD VALUE 'Applied';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.candidate_status'::regtype AND enumlabel = 'Invited') THEN
    ALTER TYPE public.candidate_status ADD VALUE 'Invited';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.candidate_status'::regtype AND enumlabel = 'In Progress') THEN
    ALTER TYPE public.candidate_status ADD VALUE 'In Progress';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = 'public.candidate_status'::regtype AND enumlabel = 'Completed') THEN
    ALTER TYPE public.candidate_status ADD VALUE 'Completed';
  END IF;
END
$$;
