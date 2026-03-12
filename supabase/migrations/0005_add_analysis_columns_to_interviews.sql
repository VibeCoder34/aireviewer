-- Add analysis columns to interviews table for AI-powered candidate evaluation
-- Run this migration to enable the /api/interviews/analyze endpoint

-- Add analysis column to store AI evaluation results
ALTER TABLE public.interviews 
ADD COLUMN IF NOT EXISTS analysis JSONB;

-- Add analyzed_at timestamp to track when analysis was performed
ALTER TABLE public.interviews 
ADD COLUMN IF NOT EXISTS analyzed_at TIMESTAMPTZ;

-- Comment on the analysis column structure
COMMENT ON COLUMN public.interviews.analysis IS 'AI-generated interview analysis JSON with structure:
{
  "overallScore": number (0-100),
  "verdict": "Highly Recommended" | "Recommended" | "Maybe" | "Not Recommended",
  "summary": string,
  "skillScores": [{ "skill": string, "score": number, "rationale": string }],
  "sentimentMetrics": { "confidence": number, "engagement": number, "clarity": number },
  "strengths": string[],
  "improvements": string[],
  "transcriptAnalysis": [{ "questionIndex": number, "deepDive": string }]
}';

-- Create index for faster queries on analyzed interviews
CREATE INDEX IF NOT EXISTS idx_interviews_analyzed_at 
ON public.interviews (analyzed_at) 
WHERE analyzed_at IS NOT NULL;

-- Create index for filtering by verdict (extracted from JSONB)
CREATE INDEX IF NOT EXISTS idx_interviews_analysis_verdict 
ON public.interviews ((analysis->>'verdict')) 
WHERE analysis IS NOT NULL;

-- Create index for filtering by overall score (extracted from JSONB)
CREATE INDEX IF NOT EXISTS idx_interviews_analysis_score 
ON public.interviews (((analysis->>'overallScore')::int)) 
WHERE analysis IS NOT NULL;
