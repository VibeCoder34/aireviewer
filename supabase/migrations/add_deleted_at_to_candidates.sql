-- Add soft delete support to candidates table
ALTER TABLE candidates
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

-- Create index for efficient filtering of non-deleted candidates
CREATE INDEX IF NOT EXISTS idx_candidates_deleted_at ON candidates (deleted_at)
WHERE deleted_at IS NULL;

-- Add comment for documentation
COMMENT ON COLUMN candidates.deleted_at IS 'Soft delete timestamp. NULL means active, non-NULL means deleted.';
