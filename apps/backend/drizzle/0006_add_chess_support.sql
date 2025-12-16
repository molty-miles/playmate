-- Migration: 0006_add_chess_support.sql
-- Adds chess game support with game_type enum and related fields
--
-- Changes:
-- 1. Create game_type enum for checkers vs chess distinction
-- 2. Add chess_standard value to rule_type enum
-- 3. Add game_type column to games table
-- 4. Add active_capture_position for checkers continuation rules
-- 5. Add must_continue_capture flag for mandatory capture tracking

-- Step 1: Create game_type enum
DO $$ BEGIN
 CREATE TYPE "game_type" AS ENUM('checkers', 'chess');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

-- Step 2: Add chess_standard value to rule_type enum
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_type t
        JOIN pg_enum e ON t.oid = e.enumtypid
        WHERE t.typname = 'rule_type' AND e.enumlabel = 'chess_standard'
    ) THEN
        ALTER TYPE "rule_type" ADD VALUE 'chess_standard';
    END IF;
END $$;
--> statement-breakpoint

-- Step 3: Add game_type column to games table (defaults to 'checkers' for backward compatibility)
ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "game_type" "game_type" DEFAULT 'checkers' NOT NULL;
--> statement-breakpoint

-- Step 4: Add active_capture_position column for checkers multi-jump tracking
ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "active_capture_position" json;
--> statement-breakpoint

-- Step 5: Add must_continue_capture column for mandatory capture enforcement
ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "must_continue_capture" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint

-- Step 6: Add index on game_type for filtering by game type
CREATE INDEX IF NOT EXISTS "games_game_type_idx" ON "games" ("game_type");
