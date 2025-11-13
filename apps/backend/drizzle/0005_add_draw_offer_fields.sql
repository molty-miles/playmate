-- Migration: Add draw offer fields to games table
-- Description: Adds columns to track draw offers between players

-- Add draw_offered_by column (references users.id)
ALTER TABLE games
ADD COLUMN draw_offered_by UUID REFERENCES users(id);

-- Add draw_offered_at column (timestamp)
ALTER TABLE games
ADD COLUMN draw_offered_at TIMESTAMP;

-- Add comment for documentation
COMMENT ON COLUMN games.draw_offered_by IS 'User ID of the player who offered the draw';
COMMENT ON COLUMN games.draw_offered_at IS 'Timestamp when the draw was offered';
