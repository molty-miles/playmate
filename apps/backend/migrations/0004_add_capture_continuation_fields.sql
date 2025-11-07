-- Add fields for tracking multi-jump capture continuation state
-- This enables the African Draft variant to properly handle sequential captures

-- Add active_capture_position field to track which piece is mid-capture
ALTER TABLE games ADD COLUMN IF NOT EXISTS active_capture_position json;

-- Add must_continue_capture flag to indicate if a capture sequence is ongoing
ALTER TABLE games ADD COLUMN IF NOT EXISTS must_continue_capture integer DEFAULT 0 NOT NULL;

-- Comment on the new columns for documentation
COMMENT ON COLUMN games.active_capture_position IS 'Position {row, col} of piece that must continue capturing in multi-jump sequence. Null when no active capture.';
COMMENT ON COLUMN games.must_continue_capture IS 'Boolean (0/1) indicating if current player must continue a multi-jump capture sequence with the same piece.';
