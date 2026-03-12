-- Migration: Dashboard and Settings Real Data Support
-- Adds settings column to organizations and ensures all required columns exist

-- 1. Add settings JSONB column to organizations table
ALTER TABLE public.organizations 
ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.organizations.settings IS 'Organization settings JSON with structure:
{
  "ai": {
    "voice": "neutral" | "male" | "female",
    "difficulty": 1-10,
    "customGreeting": string
  },
  "branding": {
    "color": "#hex"
  },
  "notifications": {
    "emailEnabled": boolean
  },
  "emailTemplates": {
    "welcome": { "enabled": boolean, "subject": string, "body": string },
    "completion": { "enabled": boolean, "subject": string, "body": string },
    "statusUpdate": { "enabled": boolean, "subject": string, "body": string }
  }
}';

-- 2. Ensure interviews table has all required columns
ALTER TABLE public.interviews
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'PENDING';

ALTER TABLE public.interviews
ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ;

ALTER TABLE public.interviews
ADD COLUMN IF NOT EXISTS recording_url TEXT;

ALTER TABLE public.interviews
ADD COLUMN IF NOT EXISTS analysis JSONB;

ALTER TABLE public.interviews
ADD COLUMN IF NOT EXISTS analyzed_at TIMESTAMPTZ;

COMMENT ON COLUMN public.interviews.analysis IS 'AI-generated interview analysis JSON';
COMMENT ON COLUMN public.interviews.status IS 'Interview status: PENDING, IN_PROGRESS, COMPLETED, FAILED';

-- 3. Ensure candidates table has sentiment column for dashboard
ALTER TABLE public.candidates
ADD COLUMN IF NOT EXISTS sentiment TEXT DEFAULT 'Confident';

ALTER TABLE public.candidates
ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'Magic Link';

-- 4. Ensure jobs table has all required columns
ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS department TEXT DEFAULT 'Engineering';

ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS ai_instructions TEXT;

ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS seniority_focus TEXT DEFAULT 'Professional';

ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS persona TEXT DEFAULT 'Professional';

ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS skills TEXT[] DEFAULT '{}';

ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS must_ask_questions TEXT[] DEFAULT '{}';

-- 5. Performance indexes
CREATE INDEX IF NOT EXISTS idx_interviews_status ON public.interviews(status);
CREATE INDEX IF NOT EXISTS idx_interviews_analysis ON public.interviews(analysis) WHERE analysis IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_interviews_created_at ON public.interviews(created_at);
CREATE INDEX IF NOT EXISTS idx_candidates_status ON public.candidates(status);
CREATE INDEX IF NOT EXISTS idx_candidates_created_at ON public.candidates(created_at);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON public.jobs(status);

-- 6. Index for analysis score queries
CREATE INDEX IF NOT EXISTS idx_interviews_analysis_score 
ON public.interviews (((analysis->>'overallScore')::int)) 
WHERE analysis IS NOT NULL;

-- 7. Add RLS policy for organizations update (settings)
DROP POLICY IF EXISTS "organizations_update_own_org" ON public.organizations;
CREATE POLICY "organizations_update_own_org"
ON public.organizations
FOR UPDATE
TO authenticated
USING (id = public.current_org_id())
WITH CHECK (id = public.current_org_id());

-- 8. Create a view for dashboard stats (optional, for easier querying)
CREATE OR REPLACE VIEW public.dashboard_stats AS
SELECT 
  o.id AS org_id,
  (SELECT COUNT(*) FROM public.jobs j WHERE j.org_id = o.id AND j.status = 'ACTIVE') AS active_jobs,
  (SELECT COUNT(*) FROM public.interviews i WHERE i.org_id = o.id AND i.status = 'COMPLETED') AS total_interviews,
  (SELECT ROUND(AVG((i.analysis->>'overallScore')::numeric), 0) 
   FROM public.interviews i 
   WHERE i.org_id = o.id AND i.status = 'COMPLETED' AND i.analysis IS NOT NULL) AS avg_score
FROM public.organizations o;

-- Grant access to the view
GRANT SELECT ON public.dashboard_stats TO authenticated;
