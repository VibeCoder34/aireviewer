-- Add phone column and denormalized latest evaluation fields for server-side filtering/sorting.

-- 1. Phone column for candidate contact
ALTER TABLE public.candidates
  ADD COLUMN IF NOT EXISTS phone text;

COMMENT ON COLUMN public.candidates.phone IS 'Candidate phone number from bulk upload or manual entry.';

-- 2. Cached latest verdict/score from most recent completed interview (for API filter/sort)
ALTER TABLE public.candidates
  ADD COLUMN IF NOT EXISTS latest_verdict text;

ALTER TABLE public.candidates
  ADD COLUMN IF NOT EXISTS latest_overall_score integer;

COMMENT ON COLUMN public.candidates.latest_verdict IS 'Verdict from latest completed interview (e.g. Highly Recommended).';
COMMENT ON COLUMN public.candidates.latest_overall_score IS 'Overall score (0-100) from latest completed interview.';

-- 3. Backfill from latest completed interview per candidate
WITH latest_interview AS (
  SELECT DISTINCT ON (candidate_id)
    candidate_id,
    (analysis->>'verdict')::text AS verdict,
    (analysis->>'overallScore')::int AS score
  FROM public.interviews
  WHERE deleted_at IS NULL
    AND status = 'COMPLETED'
    AND analysis IS NOT NULL
  ORDER BY candidate_id, created_at DESC
)
UPDATE public.candidates c
SET
  latest_verdict = li.verdict,
  latest_overall_score = li.score
FROM latest_interview li
WHERE c.id = li.candidate_id
  AND c.deleted_at IS NULL;

-- 4. Indexes for filtering and sorting
CREATE INDEX IF NOT EXISTS idx_candidates_latest_verdict
  ON public.candidates (latest_verdict)
  WHERE latest_verdict IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_candidates_latest_overall_score
  ON public.candidates (latest_overall_score)
  WHERE latest_overall_score IS NOT NULL;
