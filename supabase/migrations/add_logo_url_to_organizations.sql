-- Add logo_url column to organizations table
ALTER TABLE organizations
ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- Add comment for documentation
COMMENT ON COLUMN organizations.logo_url IS 'Path to the organization logo in Supabase Storage (logos bucket)';
