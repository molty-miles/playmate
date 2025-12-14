/**
 * CheckersEscrowV4 Contract ABI (Shared)
 * Used by both backend and frontend
 */

export const CHECKERS_ESCROW_V4_ABI = [
    // Game state view function
    {
        type: 'function',
        name: 'games',
        stateMutability: 'view',
        inputs: [{ name: '', type: 'uint256' }],
        outputs: [
            { name: 'gameId', type: 'uint96' },
            { name: 'stakeAmount', type: 'uint96' },
            { name: 'startTime', type: 'uint32' },
            { name: 'state', type: 'uint8' },
            { name: 'host', type: 'address' },
            { name: 'opponent', type: 'address' },
            { name: 'token', type: 'address' },
            { name: 'allowedOpponent', type: 'address' },
        ],
    },
] as const;

// Game state enum (matches contract)
export enum GameState {
    NON_EXISTENT = 0,
    PENDING = 1,
    PLAYING = 2,
    COMPLETED = 3,
    CANCELLED = 4,
}

// Game outcome enum (matches contract)
export enum GameOutcome {
    HOST_WINS = 1,
    OPPONENT_WINS = 2,
    DRAW = 3,
}

// ============================================================
// TOURNAMENT CONTRACT ABIs (Shared)
// ============================================================

/**
 * USDC Token Configuration
 * Base network USDC uses 6 decimals
 */
export const USDC_DECIMALS = 6;
export const USDC_MULTIPLIER = 10 ** USDC_DECIMALS; // 1_000_000

/**
 * Tournament State Enum (matches SwissTournamentFixed.sol)
 */
export enum TournamentState {
    Registration = 0,
    Active = 1,
    Completed = 2,
    Cancelled = 3,
}

/**
 * Match Result Enum (matches contract)
 */
export enum MatchResult {
    Pending = 0,
    PlayerAWins = 1,
    PlayerBWins = 2,
    Draw = 3,
}

/**
 * Swiss Tournament - getTournamentInfo() ABI
 */
export const SWISS_TOURNAMENT_INFO_ABI = [{
    inputs: [],
    name: "getTournamentInfo",
    outputs: [
        { name: "name", type: "string" },
        { name: "tournamentState", type: "uint8" },
        { name: "registeredCount", type: "uint256" },
        { name: "round", type: "uint256" },
        { name: "vaultAddress", type: "address" }
    ],
    stateMutability: "view",
    type: "function"
}] as const;

/**
 * Swiss Tournament - config() ABI
 */
export const SWISS_TOURNAMENT_CONFIG_ABI = [{
    inputs: [],
    name: "config",
    outputs: [
        { name: "tournamentType", type: "uint8" },
        { name: "name", type: "string" },
        { name: "description", type: "string" },
        { name: "maxPlayers", type: "uint256" },
        { name: "registrationMode", type: "uint8" },
        { name: "entryFee", type: "uint256" },
        { name: "startTime", type: "uint256" },
        { name: "endTime", type: "uint256" },
        { name: "host", type: "address" },
        { name: "gameAddress", type: "address" },
        { name: "seedingMode", type: "uint8" },
        { name: "passcodeHash", type: "bytes32" },
        { name: "autoStart", type: "bool" },
        { name: "minPlayers", type: "uint256" },
        { name: "bracketSize", type: "uint256" }
    ],
    stateMutability: "view",
    type: "function"
}] as const;

/**
 * Tournament Factory - createTournament() ABI
 */
export const TOURNAMENT_FACTORY_ABI = [
    {
        type: 'function',
        name: 'createTournament',
        stateMutability: 'nonpayable',
        inputs: [
            { name: 'tournamentType', type: 'uint8' },
            {
                name: 'config', type: 'tuple', components: [
                    { name: 'tournamentType', type: 'uint8' },
                    { name: 'name', type: 'string' },
                    { name: 'description', type: 'string' },
                    { name: 'maxPlayers', type: 'uint256' },
                    { name: 'registrationMode', type: 'uint8' },
                    { name: 'entryFee', type: 'uint256' },
                    { name: 'startTime', type: 'uint256' },
                    { name: 'endTime', type: 'uint256' },
                    { name: 'host', type: 'address' },
                    { name: 'gameAddress', type: 'address' },
                    { name: 'seedingMode', type: 'uint8' },
                    { name: 'whitelist', type: 'address[]' },
                    { name: 'passcodeHash', type: 'bytes32' },
                    {
                        name: 'prizes', type: 'tuple', components: [
                            { name: 'first', type: 'uint256' },
                            { name: 'second', type: 'uint256' },
                            { name: 'third', type: 'uint256' },
                            { name: 'rebatePercent', type: 'uint256' },
                            { name: 'platformFee', type: 'uint256' }
                        ]
                    },
                    { name: 'autoStart', type: 'bool' },
                    { name: 'minPlayers', type: 'uint256' },
                    { name: 'seedList', type: 'address[]' },
                    { name: 'bracketSize', type: 'uint256' }
                ]
            }
        ],
        outputs: [{ name: 'tournament', type: 'address' }],
    },
    {
        type: 'event',
        name: 'TournamentCreated',
        inputs: [
            { name: 'tournamentAddress', type: 'address', indexed: true },
            { name: 'tournamentId', type: 'uint256', indexed: true },
            { name: 'creator', type: 'address', indexed: true },
            { name: 'tournamentType', type: 'uint8', indexed: false }
        ],
    },
] as const;

/**
 * Swiss Tournament - registerPlayer() ABIs
 */
export const SWISS_TOURNAMENT_REGISTER_ABI = [
    {
        type: 'function',
        name: 'registerPlayer',
        stateMutability: 'nonpayable',
        inputs: [],
        outputs: [],
    },
    {
        type: 'function',
        name: 'registerPlayer',
        stateMutability: 'nonpayable',
        inputs: [{ name: 'passcode', type: 'bytes32' }],
        outputs: [],
    },
] as const;

/**
 * Swiss Tournament - postMatchResult() ABI
 */
export const SWISS_TOURNAMENT_MATCH_ABI = [{
    type: 'function',
    name: 'postMatchResult',
    stateMutability: 'nonpayable',
    inputs: [
        { name: 'matchIndex', type: 'uint256' },
        { name: 'result', type: 'uint8' },
        { name: 'nonce', type: 'uint256' },
        { name: 'deadline', type: 'uint256' },
        { name: 'signature', type: 'bytes' }
    ],
    outputs: [],
}] as const;
