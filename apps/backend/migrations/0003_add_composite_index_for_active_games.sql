-- Migration: Add composite index for active games queries
-- Improves performance of queries that filter by game_mode, status, and created_at

-- Create composite index for faster active games lookups
CREATE INDEX IF NOT EXISTS games_mode_status_created_idx
ON games (game_mode, status, created_at DESC);
