-- ATS Pipeline (Part 2/2): Migrate data and set default.
-- Run after 0009 so new enum values are committed and can be used.

UPDATE public.candidates SET status = 'Applied' WHERE status = 'Screening';
UPDATE public.candidates SET status = 'Completed' WHERE status IN ('Shortlisted', 'Hired');
-- Rejected stays as Rejected

ALTER TABLE public.candidates
  ALTER COLUMN status SET DEFAULT 'Applied';

COMMENT ON COLUMN public.candidates.status IS 'ATS pipeline: Applied, Invited, In Progress, Completed; or Rejected';
