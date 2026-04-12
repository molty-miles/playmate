/**
 * @fileoverview Application-wide constants
 *
 * Single source of truth for magic numbers and configuration defaults.
 * Environment-specific overrides should come from process.env; these are fallbacks.
 */

// ---------------------------------------------------------------------------
// Blockchain / Contract
// ---------------------------------------------------------------------------

/** Default chain ID — Base Sepolia testnet */
export const DEFAULT_CHAIN_ID = 84532;

/** Ethereum zero address */
export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as const;

/** Ethereum zero bytes32 */
export const ZERO_BYTES32 =
  "0x0000000000000000000000000000000000000000000000000000000000000000" as const;

// ---------------------------------------------------------------------------
// USDC / Token math
// ---------------------------------------------------------------------------

/** USDC has 6 decimal places — multiply human-readable amounts by this */
export const USDC_DECIMALS = 1_000_000;

// ---------------------------------------------------------------------------
// Signature
// ---------------------------------------------------------------------------

/** How long (in minutes) a signed game result remains valid */
export const DEFAULT_SIGNATURE_VALIDITY_MINUTES = 30;

// ---------------------------------------------------------------------------
// Game engine — memory management
// ---------------------------------------------------------------------------

/** How often (ms) to evict idle engines from the in-process cache */
export const ENGINE_CLEANUP_INTERVAL_MS = 45_000;

/** Engine idle timeout (ms) — engines unused longer than this are evicted */
export const ENGINE_IDLE_TIMEOUT_MS = 90_000;

/** Maximum number of game engines to keep in memory simultaneously */
export const MAX_ENGINES_IN_MEMORY = 120;

// ---------------------------------------------------------------------------
// AI
// ---------------------------------------------------------------------------

/** Maximum search depth for the hard AI minimax */
export const AI_MAX_DEPTH = 3;

/** Wall-clock time budget (ms) for a single AI move — competitive/spectator mode */
export const AI_TIME_LIMIT_MS = 800;

/**
 * Wall-clock time budget for AI in free-play/practice mode.
 * Player is actively waiting so we cut the search short for snappier responses.
 * The slight reduction in play quality is imperceptible to casual players.
 */
export const AI_TIME_LIMIT_FREE_PLAY_MS = 200;

/** Max entries in the AI transposition table (memory vs. hit-rate trade-off) */
export const AI_MAX_TT_SIZE = 5_000;

// ---------------------------------------------------------------------------
// API defaults
// ---------------------------------------------------------------------------

/** Default number of entries returned by the leaderboard endpoint */
export const DEFAULT_LEADERBOARD_LIMIT = 100;
