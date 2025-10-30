-- Add game_mode enum type
DO $$ BEGIN
 CREATE TYPE "game_mode" AS ENUM('competitive', 'free_play');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

-- Add ai_difficulty enum type
DO $$ BEGIN
 CREATE TYPE "ai_difficulty" AS ENUM('easy', 'medium', 'hard');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint

-- Add game_mode column to games table with default value
ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "game_mode" "game_mode" DEFAULT 'competitive' NOT NULL;
--> statement-breakpoint

-- Add ai_difficulty column to games table (nullable)
ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "ai_difficulty" "ai_difficulty";
