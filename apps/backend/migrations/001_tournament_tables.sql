-- ============================================================
-- TOURNAMENT SYSTEM DATABASE MIGRATION
-- Run this script on Neon Console
-- ============================================================
-- This migration creates all tables required for the tournament
-- system including Swiss and Single Elimination tournaments.
-- ============================================================

-- ============================================================
-- STEP 1: CREATE ENUMS (if they don't exist)
-- ============================================================

DO $$ BEGIN
    CREATE TYPE tournament_status AS ENUM (
        'registration',
        'running',
        'finalized',
        'completed',
        'cancelled',
        'emergency'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE match_result AS ENUM (
        'pending',
        'player_a_wins',
        'player_b_wins',
        'draw'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE evidence_type AS ENUM (
        'move_log',
        'timeout_proof',
        'video_recording',
        'screenshot',
        'dispute_evidence'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================
-- STEP 2: CREATE TOURNAMENTS TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS tournaments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contract_tournament_id BIGINT NOT NULL UNIQUE,
    contract_address VARCHAR(42) NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    game_type game_type NOT NULL,  -- Uses existing 'game_type' enum (checkers, chess)
    tournament_type INTEGER NOT NULL DEFAULT 0,  -- 0=Swiss, 1=SingleElimination
    registration_mode INTEGER NOT NULL DEFAULT 0,  -- 0=Free, 1=Paid
    max_players INTEGER NOT NULL,
    entry_fee BIGINT NOT NULL,
    start_time TIMESTAMP,
    registration_period INTEGER NOT NULL,  -- in seconds
    current_round INTEGER NOT NULL DEFAULT 0,
    total_rounds INTEGER,
    bracket_size INTEGER,  -- For Single Elimination
    status tournament_status NOT NULL DEFAULT 'registration',
    prize_pool BIGINT NOT NULL DEFAULT 0,
    platform_fee BIGINT NOT NULL DEFAULT 0,
    rebate_pool BIGINT NOT NULL DEFAULT 0,
    creator_id UUID REFERENCES users(id),
    pairing_submitter VARCHAR(42) NOT NULL,
    backend_oracle VARCHAR(42) NOT NULL,
    whitelist JSONB,  -- Array of addresses
    passcode_hash VARCHAR(66),
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    started_at TIMESTAMP,
    finalized_at TIMESTAMP,
    completed_at TIMESTAMP
);

-- Indexes for tournaments
CREATE INDEX IF NOT EXISTS tournaments_contract_id_idx ON tournaments(contract_tournament_id);
CREATE INDEX IF NOT EXISTS tournaments_status_idx ON tournaments(status);
CREATE INDEX IF NOT EXISTS tournaments_created_at_idx ON tournaments(created_at);
CREATE INDEX IF NOT EXISTS tournaments_status_created_at_idx ON tournaments(status, created_at);

-- ============================================================
-- STEP 3: CREATE TOURNAMENT_PLAYERS TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS tournament_players (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),
    wallet_address VARCHAR(42) NOT NULL,
    score INTEGER NOT NULL DEFAULT 0,  -- Doubled for half-points (e.g., 5.5 = 11)
    buchholz_score INTEGER NOT NULL DEFAULT 0,  -- Tiebreaker score
    has_withdrawn INTEGER NOT NULL DEFAULT 0,  -- 0=active, 1=withdrawn
    claimed_prize INTEGER NOT NULL DEFAULT 0,  -- 0=not claimed, 1=claimed
    claimed_rebate INTEGER NOT NULL DEFAULT 0,  -- 0=not claimed, 1=claimed
    total_claimed BIGINT NOT NULL DEFAULT 0,
    registered_at TIMESTAMP NOT NULL DEFAULT NOW(),
    
    -- Ensure a player can only register once per tournament
    UNIQUE(tournament_id, user_id)
);

-- Indexes for tournament_players
CREATE INDEX IF NOT EXISTS tournament_players_tournament_id_idx ON tournament_players(tournament_id);
CREATE INDEX IF NOT EXISTS tournament_players_user_id_idx ON tournament_players(user_id);
CREATE INDEX IF NOT EXISTS tournament_players_tournament_user_idx ON tournament_players(tournament_id, user_id);
CREATE INDEX IF NOT EXISTS tournament_players_score_idx ON tournament_players(tournament_id, score);

-- ============================================================
-- STEP 4: CREATE TOURNAMENT_MATCHES TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS tournament_matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    round INTEGER NOT NULL,
    match_index INTEGER NOT NULL,  -- Index in contract matches array
    player_a_id UUID REFERENCES users(id),
    player_b_id UUID REFERENCES users(id),  -- NULL for bye
    game_id UUID REFERENCES games(id),  -- Links to actual game
    result match_result NOT NULL DEFAULT 'pending',
    recorded_onchain INTEGER NOT NULL DEFAULT 0,  -- 0=not recorded, 1=recorded
    onchain_txhash VARCHAR(66),
    backend_proof_json JSONB,  -- Evidence/proof data
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    recorded_at TIMESTAMP,
    
    -- Ensure unique match per tournament/round/index
    UNIQUE(tournament_id, round, match_index)
);

-- Indexes for tournament_matches
CREATE INDEX IF NOT EXISTS tournament_matches_tournament_id_idx ON tournament_matches(tournament_id);
CREATE INDEX IF NOT EXISTS tournament_matches_round_idx ON tournament_matches(tournament_id, round);
CREATE INDEX IF NOT EXISTS tournament_matches_game_id_idx ON tournament_matches(game_id);
CREATE INDEX IF NOT EXISTS tournament_matches_t_r_m_idx ON tournament_matches(tournament_id, round, match_index);

-- ============================================================
-- STEP 5: CREATE TOURNAMENT_ROUNDS TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS tournament_rounds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    round_number INTEGER NOT NULL,
    pairings_submitted INTEGER NOT NULL DEFAULT 0,  -- 0=not submitted, 1=submitted
    all_matches_completed INTEGER NOT NULL DEFAULT 0,  -- 0=in progress, 1=completed
    started_at TIMESTAMP NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP,
    
    -- Ensure unique round per tournament
    UNIQUE(tournament_id, round_number)
);

-- Indexes for tournament_rounds
CREATE INDEX IF NOT EXISTS tournament_rounds_tournament_id_idx ON tournament_rounds(tournament_id);
CREATE INDEX IF NOT EXISTS tournament_rounds_t_r_idx ON tournament_rounds(tournament_id, round_number);

-- ============================================================
-- STEP 6: CREATE TOURNAMENT_PAIRINGS_SUBMISSIONS TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS tournament_pairings_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    round INTEGER NOT NULL,
    pairings_payload_hash VARCHAR(66) NOT NULL,  -- keccak256 hash
    pairings_data JSONB NOT NULL,  -- Full pairings array
    seed VARCHAR(66),  -- Deterministic seed for pairing generation
    submitter_address VARCHAR(42) NOT NULL,
    txhash VARCHAR(66) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Indexes for tournament_pairings_submissions
CREATE INDEX IF NOT EXISTS tournament_pairings_tournament_id_idx ON tournament_pairings_submissions(tournament_id);
CREATE INDEX IF NOT EXISTS tournament_pairings_t_r_idx ON tournament_pairings_submissions(tournament_id, round);
CREATE INDEX IF NOT EXISTS tournament_pairings_txhash_idx ON tournament_pairings_submissions(txhash);

-- ============================================================
-- STEP 7: CREATE TOURNAMENT_EVIDENCE TABLE
-- ============================================================

CREATE TABLE IF NOT EXISTS tournament_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id UUID NOT NULL REFERENCES tournament_matches(id) ON DELETE CASCADE,
    evidence_type evidence_type NOT NULL,
    ipfs_cid VARCHAR(100),  -- IPFS content identifier
    s3_url TEXT,  -- S3 URL for video/screenshots
    data_json JSONB,  -- Inline evidence data (move logs, timestamps)
    uploaded_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Indexes for tournament_evidence
CREATE INDEX IF NOT EXISTS tournament_evidence_match_id_idx ON tournament_evidence(match_id);
CREATE INDEX IF NOT EXISTS tournament_evidence_type_idx ON tournament_evidence(evidence_type);

-- ============================================================
-- STEP 8: CREATE TOURNAMENT_NONCES TABLE (H-01 Security Fix)
-- ============================================================
-- This table persists EIP-712 signature nonces across backend restarts
-- to prevent nonce desync issues with smart contracts

CREATE TABLE IF NOT EXISTS tournament_nonces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tournament_address VARCHAR(42) NOT NULL,
    signer_address VARCHAR(42) NOT NULL,
    nonce INTEGER NOT NULL DEFAULT 0,
    role VARCHAR(20) NOT NULL,  -- 'pairing' or 'oracle'
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    
    -- Ensure unique nonce per tournament/signer combination
    UNIQUE(tournament_address, signer_address)
);

-- Indexes for tournament_nonces
CREATE INDEX IF NOT EXISTS tournament_nonces_t_s_idx ON tournament_nonces(tournament_address, signer_address);

-- ============================================================
-- STEP 9: GRANT PERMISSIONS (if needed for your Neon setup)
-- ============================================================
-- Uncomment if you need to grant permissions to a specific role

-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO your_role;
-- GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO your_role;

-- ============================================================
-- MIGRATION COMPLETE!
-- ============================================================
-- 
-- Tables created:
--   1. tournaments - Main tournament configuration
--   2. tournament_players - Player registrations and scores
--   3. tournament_matches - Match pairings and results
--   4. tournament_rounds - Round progress tracking
--   5. tournament_pairings_submissions - On-chain pairing submissions
--   6. tournament_evidence - Match evidence for disputes
--   7. tournament_nonces - EIP-712 nonce persistence (H-01 fix)
--
-- Enums created:
--   - tournament_status
--   - match_result
--   - evidence_type
--
-- ============================================================
