-- Migration: Add database indexes and make wallet_address unique
-- This migration includes:
-- 1. Add UNIQUE constraint to wallet_address (primary identifier)
-- 2. Add performance indexes for games table
-- 3. Add index for transactions.user_id
-- 4. Add index for users.wallet_address (for lookups)

-- Step 1: Add UNIQUE constraint to wallet_address
-- This ensures wallet addresses are truly unique (primary identifier)
-- Using DO block to handle case where constraint already exists
DO $$ BEGIN
 ALTER TABLE "users" ADD CONSTRAINT "users_wallet_address_unique" UNIQUE("wallet_address");
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- Step 2: Create indexes for games table (improves query performance)
-- Index on player1_id for user game lookups
CREATE INDEX IF NOT EXISTS "games_player1_id_idx" ON "games" ("player1_id");

-- Index on player2_id for user game lookups
CREATE INDEX IF NOT EXISTS "games_player2_id_idx" ON "games" ("player2_id");

-- Index on status for active game filtering (waiting, playing, etc.)
CREATE INDEX IF NOT EXISTS "games_status_idx" ON "games" ("status");

-- Index on created_at for chronological ordering
CREATE INDEX IF NOT EXISTS "games_created_at_idx" ON "games" ("created_at");

-- Index on game_mode for filtering competitive vs free_play
CREATE INDEX IF NOT EXISTS "games_game_mode_idx" ON "games" ("game_mode");

-- Composite index on status + created_at for efficient active game queries with ordering
CREATE INDEX IF NOT EXISTS "games_status_created_at_idx" ON "games" ("status", "created_at");

-- Step 3: Create index on transactions.user_id for user transaction history
CREATE INDEX IF NOT EXISTS "transactions_user_id_idx" ON "transactions" ("user_id");

-- Step 4: Create index on users.wallet_address for wallet-based auth lookups
CREATE INDEX IF NOT EXISTS "users_wallet_address_idx" ON "users" ("wallet_address");
