DO $$ BEGIN
 CREATE TYPE "evidence_type" AS ENUM('move_log', 'timeout_proof', 'video_recording', 'screenshot', 'dispute_evidence');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "game_type" AS ENUM('checkers', 'chess');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "match_result" AS ENUM('pending', 'player_a_wins', 'player_b_wins', 'draw');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "tournament_status" AS ENUM('registration', 'running', 'finalized', 'completed', 'cancelled', 'emergency');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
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
END $$;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tournament_evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"match_id" uuid NOT NULL,
	"evidence_type" "evidence_type" NOT NULL,
	"ipfs_cid" varchar(100),
	"s3_url" text,
	"data_json" json,
	"uploaded_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tournament_matches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"round" integer NOT NULL,
	"match_index" integer NOT NULL,
	"player_a_id" uuid,
	"player_b_id" uuid,
	"game_id" uuid,
	"result" "match_result" DEFAULT 'pending' NOT NULL,
	"recorded_onchain" integer DEFAULT 0 NOT NULL,
	"onchain_txhash" varchar(66),
	"backend_proof_json" json,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"recorded_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tournament_nonces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_address" varchar(42) NOT NULL,
	"signer_address" varchar(42) NOT NULL,
	"nonce" integer DEFAULT 0 NOT NULL,
	"role" varchar(20) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tournament_pairings_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"round" integer NOT NULL,
	"pairings_payload_hash" varchar(66) NOT NULL,
	"pairings_data" json NOT NULL,
	"seed" varchar(66),
	"submitter_address" varchar(42) NOT NULL,
	"txhash" varchar(66),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tournament_players" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"wallet_address" varchar(42) NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"buchholz_score" integer DEFAULT 0 NOT NULL,
	"has_withdrawn" integer DEFAULT 0 NOT NULL,
	"claimed_prize" integer DEFAULT 0 NOT NULL,
	"claimed_rebate" integer DEFAULT 0 NOT NULL,
	"total_claimed" bigint DEFAULT 0 NOT NULL,
	"registered_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tournament_rounds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tournament_id" uuid NOT NULL,
	"round_number" integer NOT NULL,
	"pairings_submitted" integer DEFAULT 0 NOT NULL,
	"all_matches_completed" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"completed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tournaments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contract_tournament_id" bigint NOT NULL,
	"contract_address" varchar(42) NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" text,
	"game_type" "game_type" NOT NULL,
	"tournament_type" integer DEFAULT 0 NOT NULL,
	"registration_mode" integer DEFAULT 0 NOT NULL,
	"max_players" integer NOT NULL,
	"entry_fee" bigint NOT NULL,
	"start_time" timestamp,
	"registration_period" integer NOT NULL,
	"current_round" integer DEFAULT 0 NOT NULL,
	"total_rounds" integer,
	"bracket_size" integer,
	"status" "tournament_status" DEFAULT 'registration' NOT NULL,
	"prize_pool" bigint DEFAULT 0 NOT NULL,
	"platform_fee" bigint DEFAULT 0 NOT NULL,
	"rebate_pool" bigint DEFAULT 0 NOT NULL,
	"creator_id" uuid,
	"pairing_submitter" varchar(42) NOT NULL,
	"backend_oracle" varchar(42) NOT NULL,
	"whitelist" json,
	"passcode_hash" varchar(66),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"started_at" timestamp,
	"finalized_at" timestamp,
	"completed_at" timestamp,
	CONSTRAINT "tournaments_contract_tournament_id_unique" UNIQUE("contract_tournament_id")
);
--> statement-breakpoint
DROP INDEX IF EXISTS "idx_games_paused_by";--> statement-breakpoint
DROP INDEX IF EXISTS "idx_games_paused_at";--> statement-breakpoint
DROP INDEX IF EXISTS "idx_games_status";--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "farcaster_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "total_earned" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "game_type" "game_type" DEFAULT 'checkers' NOT NULL;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "active_capture_position" json;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "must_continue_capture" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "draw_offered_by" uuid;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "draw_offered_at" timestamp;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "allowed_opponent" varchar(42);--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "is_private" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "username" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "display_name" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pfp_url" text;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_evidence_match_id_idx" ON "tournament_evidence" ("match_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_evidence_type_idx" ON "tournament_evidence" ("evidence_type");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_matches_tournament_id_idx" ON "tournament_matches" ("tournament_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_matches_round_idx" ON "tournament_matches" ("tournament_id","round");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_matches_game_id_idx" ON "tournament_matches" ("game_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_matches_t_r_m_idx" ON "tournament_matches" ("tournament_id","round","match_index");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_nonces_t_s_idx" ON "tournament_nonces" ("tournament_address","signer_address");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_pairings_tournament_id_idx" ON "tournament_pairings_submissions" ("tournament_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_pairings_t_r_idx" ON "tournament_pairings_submissions" ("tournament_id","round");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_pairings_txhash_idx" ON "tournament_pairings_submissions" ("txhash");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_players_tournament_id_idx" ON "tournament_players" ("tournament_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_players_user_id_idx" ON "tournament_players" ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_players_tournament_user_idx" ON "tournament_players" ("tournament_id","user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_players_score_idx" ON "tournament_players" ("tournament_id","score");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_rounds_tournament_id_idx" ON "tournament_rounds" ("tournament_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournament_rounds_t_r_idx" ON "tournament_rounds" ("tournament_id","round_number");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournaments_contract_id_idx" ON "tournaments" ("contract_tournament_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournaments_status_idx" ON "tournaments" ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournaments_created_at_idx" ON "tournaments" ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tournaments_status_created_at_idx" ON "tournaments" ("status","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "games_player1_id_idx" ON "games" ("player1_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "games_player2_id_idx" ON "games" ("player2_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "games_status_idx" ON "games" ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "games_created_at_idx" ON "games" ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "games_game_mode_idx" ON "games" ("game_mode");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "games_status_created_at_idx" ON "games" ("status","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "games_mode_status_created_idx" ON "games" ("game_mode","status","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "games_is_private_idx" ON "games" ("is_private");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "moves_game_id_idx" ON "moves" ("game_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "moves_game_id_sequence_idx" ON "moves" ("game_id","move_sequence");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "transactions_user_id_idx" ON "transactions" ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "users_wallet_address_idx" ON "users" ("wallet_address");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "games" ADD CONSTRAINT "games_draw_offered_by_users_id_fk" FOREIGN KEY ("draw_offered_by") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tournament_evidence" ADD CONSTRAINT "tournament_evidence_match_id_tournament_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "tournament_matches"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tournament_matches" ADD CONSTRAINT "tournament_matches_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tournament_matches" ADD CONSTRAINT "tournament_matches_player_a_id_users_id_fk" FOREIGN KEY ("player_a_id") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tournament_matches" ADD CONSTRAINT "tournament_matches_player_b_id_users_id_fk" FOREIGN KEY ("player_b_id") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tournament_matches" ADD CONSTRAINT "tournament_matches_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tournament_pairings_submissions" ADD CONSTRAINT "tournament_pairings_submissions_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tournament_players" ADD CONSTRAINT "tournament_players_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tournament_players" ADD CONSTRAINT "tournament_players_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tournament_rounds" ADD CONSTRAINT "tournament_rounds_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_creator_id_users_id_fk" FOREIGN KEY ("creator_id") REFERENCES "users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "users" ADD CONSTRAINT "users_wallet_address_unique" UNIQUE("wallet_address");
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;