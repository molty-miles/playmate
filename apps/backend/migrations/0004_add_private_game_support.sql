-- Migration: Add private game support for CheckersEscrowV4
-- Created: 2025-11-25
-- Description: Adds allowed_opponent and is_private fields to support private invite-only games

-- Add allowed_opponent column (null for public games, wallet address for private games)
ALTER TABLE games ADD COLUMN IF NOT EXISTS allowed_opponent VARCHAR(42);

-- Add is_private column (0 = public, 1 = private)
ALTER TABLE games ADD COLUMN IF NOT EXISTS is_private INTEGER NOT NULL DEFAULT 0;

-- Add index for filtering private vs public games
CREATE INDEX IF NOT EXISTS games_is_private_idx ON games(is_private);

-- Add comment for documentation
COMMENT ON COLUMN games.allowed_opponent IS 'Specific wallet address allowed to join (null for public games, address for private games)';
COMMENT ON COLUMN games.is_private IS 'Game visibility: 0 = public (open matchmaking), 1 = private (invite-only)';
