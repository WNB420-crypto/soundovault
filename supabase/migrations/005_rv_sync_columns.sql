-- Migration 005: Extend rv_artist_sync for the sync-artist Edge Function
--
-- Changes:
--   1. Make vnc_radio_user_id nullable (source_id from VNC Radio may not exist)
--   2. Add source_id alias column (the external ID from VNC Radio)
--   3. Add social_links JSONB
--   4. Add raw_payload JSONB (full incoming request body for debugging)
--   5. Add unique constraint on email so duplicate syncs are silently ignored

ALTER TABLE rv_artist_sync
  ALTER COLUMN vnc_radio_user_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS source_id    text,
  ADD COLUMN IF NOT EXISTS social_links jsonb default '{}',
  ADD COLUMN IF NOT EXISTS raw_payload  jsonb default '{}';

-- Unique on email so ON CONFLICT (email) works in the trigger
ALTER TABLE rv_artist_sync
  DROP CONSTRAINT IF EXISTS rv_artist_sync_email_unique;

ALTER TABLE rv_artist_sync
  ADD CONSTRAINT rv_artist_sync_email_unique UNIQUE (email);

COMMENT ON TABLE rv_artist_sync IS 'Incoming artist records from VNC Radio signup; trigger auto-creates prospects in artists table';
COMMENT ON COLUMN rv_artist_sync.source_id IS 'VNC Radio internal user ID (optional)';
COMMENT ON COLUMN rv_artist_sync.social_links IS 'Social media links passed at signup time';
COMMENT ON COLUMN rv_artist_sync.raw_payload IS 'Full sync request payload for debugging';
