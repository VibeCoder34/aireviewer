-- Part 2: Migrate existing data to new candidate_status values and set default.
-- Runs after 0007 (enum values are committed), so new values can be used here.

UPDATE public.candidates SET status = 'Screening' WHERE status IN ('PENDING', 'IN_PROGRESS');
UPDATE public.candidates SET status = 'Shortlisted' WHERE status = 'COMPLETED';
UPDATE public.candidates SET status = 'Rejected' WHERE status = 'FAILED';

ALTER TABLE public.candidates
  ALTER COLUMN status SET DEFAULT 'Screening';

COMMENT ON COLUMN public.interviews.status IS 'Interview status: PENDING, IN_PROGRESS, COMPLETED, FAILED, EXPIRED';
