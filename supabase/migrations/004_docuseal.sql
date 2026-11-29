-- Migration 004: DocuSeal integration columns
-- Adds docuseal_submission_id and signed_at to artists table

ALTER TABLE artists
  ADD COLUMN IF NOT EXISTS docuseal_submission_id text,
  ADD COLUMN IF NOT EXISTS signed_at timestamptz;

COMMENT ON COLUMN artists.docuseal_submission_id IS 'DocuSeal submission ID set when contract is sent';
COMMENT ON COLUMN artists.signed_at IS 'Timestamp when artist completed contract signature via DocuSeal';
