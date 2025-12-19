/**
 * Hook for interacting with SwissTournament contract
 * Handles player registration, prize claims, and tournament info
 * 
 * M-01 FIX: Updated ABI to match actual compiled contract
 * C-4 FIX: Resolved ABI semantic mismatch (round vs bracketSize)
 */

import { useCallback, useState } from 'react';
import { useAccount, useWriteContract, useReadContract } from 'wagmi';
import { keccak256, toBytes } from 'viem';

// Updated ABI from compiled SwissTournament contract
// Also includes register() functions for SingleEliminationTournament compatibility
const SWISS_TOURNAMENT_ABI = [
    // Registration functions - Swiss uses registerPlayer(), SingleElim uses register()
    {
        inputs: [],
        name: 'registerPlayer',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
    },
    {
        inputs: [{ name: 'passcode', type: 'bytes32' }],
        name: 'registerPlayer',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
    },
    // SingleEliminationTournament uses register() instead of registerPlayer()
    {
        inputs: [],
        name: 'register',
        outputs: [],
        stateMutability: 'payable',
        type: 'function',
    },
    {
        inputs: [{ name: 'passcode', type: 'bytes32' }],
        name: 'register',
        outputs: [],
        stateMutability: 'payable',
        type: 'function',
    },
    // Game ID registration
    {
        inputs: [
            { name: 'matchIndex', type: 'uint256' },
            { name: 'gameId', type: 'bytes32' },
        ],
        name: 'registerGameId',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
    },
    // Tournament info
    {
        inputs: [],
        name: 'getTournamentInfo',
        outputs: [
            { name: 'name', type: 'string' },
            { name: 'tournamentState', type: 'uint8' },
            { name: 'registeredCount', type: 'uint256' },
            // C-4 FIX: This field is 'round' for Swiss but 'bracketSize' for SingleElim
            { name: 'roundOrBracketSize', type: 'uint256' },
            { name: 'vaultAddress', type: 'address' },
        ],
        stateMutability: 'view',
        type: 'function',
    },
    // Player data
    {
        inputs: [{ name: '', type: 'address' }],
        name: 'players',
        outputs: [
            { name: 'score', type: 'uint32' },
            { name: 'lastActiveRound', type: 'uint32' },
            { name: 'registered', type: 'bool' },
            { name: 'withdrawn', type: 'bool' },
        ],
        stateMutability: 'view',
        type: 'function',
    },
    // Counts
    {
        inputs: [],
        name: 'getPlayerCount',
        outputs: [{ name: '', type: 'uint256' }],
        stateMutability: 'view',
        type: 'function',
    },
    {
        inputs: [],
        name: 'getMatchCount',
        outputs: [{ name: '', type: 'uint256' }],
        stateMutability: 'view',
        type: 'function',
    },
    // Match data
    {
        inputs: [{ name: '', type: 'uint256' }],
        name: 'matches',
        outputs: [
            { name: 'playerA', type: 'address' },
            { name: 'playerB', type: 'address' },
            { name: 'round', type: 'uint16' },
            { name: 'result', type: 'uint8' },
            { name: 'recorded', type: 'bool' },
        ],
        stateMutability: 'view',
        type: 'function',
    },
    // State
    {
        inputs: [],
        name: 'state',
        outputs: [{ name: '', type: 'uint8' }],
        stateMutability: 'view',
        type: 'function',
    },
    {
        inputs: [],
        name: 'currentRound',
        outputs: [{ name: '', type: 'uint256' }],
        stateMutability: 'view',
        type: 'function',
    },
    {
        inputs: [],
        name: 'tournamentId',
        outputs: [{ name: '', type: 'uint256' }],
        stateMutability: 'view',
        type: 'function',
    },
    // Nonce and Domain Separator (for signature verification)
    {
        inputs: [{ name: 'signer', type: 'address' }],
        name: 'getNonce',
        outputs: [{ name: '', type: 'uint256' }],
        stateMutability: 'view',
        type: 'function',
    },
    {
        inputs: [],
        name: 'DOMAIN_SEPARATOR',
        outputs: [{ name: '', type: 'bytes32' }],
        stateMutability: 'view',
        type: 'function',
    },
    // Whitelist check
    {
        inputs: [{ name: '', type: 'address' }],
        name: 'isWhitelisted',
        outputs: [{ name: '', type: 'bool' }],
        stateMutability: 'view',
        type: 'function',
    },
    // Config getter (returns TournamentParams struct)
    {
        inputs: [],
        name: 'config',
        outputs: [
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
            // whitelist is address[] - not directly returned by public getter
            // passcodeHash is bytes32
            { name: 'passcodeHash', type: 'bytes32' },
            // prizes struct
            {
                name: 'prizes',
                type: 'tuple',
                components: [
                    { name: 'firstPlaceBps', type: 'uint256' },
                    { name: 'secondPlaceBps', type: 'uint256' },
                    { name: 'thirdPlaceBps', type: 'uint256' },
                    { name: 'fourthPlaceBps', type: 'uint256' },
                    { name: 'platformFeeBps', type: 'uint256' },
                ],
            },
            { name: 'autoStart', type: 'bool' },
            { name: 'minPlayers', type: 'uint256' },
            // seedList is address[] - not directly returned
            { name: 'bracketSize', type: 'uint256' },
        ],
        stateMutability: 'view',
        type: 'function',
    },
    // Events
    {
        anonymous: false,
        inputs: [
            { indexed: true, name: 'player', type: 'address' },
            { indexed: false, name: 'timestamp', type: 'uint256' },
        ],
        name: 'PlayerRegistered',
        type: 'event',
    },
    {
        anonymous: false,
        inputs: [
            { indexed: true, name: 'tournamentId', type: 'uint256' },
            { indexed: false, name: 'timestamp', type: 'uint256' },
        ],
        name: 'TournamentStarted',
        type: 'event',
    },
    {
        anonymous: false,
        inputs: [
            { indexed: true, name: 'matchIndex', type: 'uint256' },
            { indexed: true, name: 'playerA', type: 'address' },
            { indexed: true, name: 'playerB', type: 'address' },
            { indexed: false, name: 'result', type: 'uint8' },
        ],
        name: 'MatchRecorded',
        type: 'event',
    },
    {
        anonymous: false,
        inputs: [
            { indexed: true, name: 'tournamentId', type: 'uint256' },
            { indexed: false, name: 'winners', type: 'address[]' },
            { indexed: false, name: 'totalPrizeDistributed', type: 'uint256' },
        ],
        name: 'TournamentCompleted',
        type: 'event',
    },
    {
        anonymous: false,
        inputs: [
            { indexed: true, name: 'gameId', type: 'bytes32' },
            { indexed: true, name: 'matchIndex', type: 'uint256' },
            { indexed: false, name: 'registrant', type: 'address' },
        ],
        name: 'GameIdRegistered',
        type: 'event',
    },
] as const;

// Tournament state enum
export enum TournamentState {
    Registration = 0,
    Active = 1,
    Completed = 2,
    Cancelled = 3,
}

interface TournamentInfo {
    name: string;
    state: TournamentState;
    registeredCount: number;
    // C-4 FIX: Interpret 4th return value based on tournamentType
    roundOrBracketSize: number;
    currentRound?: number; // Only for Swiss, undefined for SingleElim to avoid confusion
    bracketSize?: number; // Only for SingleElim
    vaultAddress: `0x${string}`;
    // Added from config
    entryFee: bigint;
    startTime: bigint;
    maxPlayers: bigint;
    registrationMode: number;
    host: `0x${string}`;
    tournamentType: number; // 0 = Swiss, 1 = SingleElimination, 2 = RoundRobin
}

interface PlayerInfo {
    score: number;
    lastActiveRound: number;
    registered: boolean;
    withdrawn: boolean;
}

interface MatchInfo {
    playerA: `0x${string}`;
    playerB: `0x${string}`;
    round: number;
    result: number;
    recorded: boolean;
}

export function useSwissTournament(tournamentAddress: `0x${string}` | undefined) {
    const { address } = useAccount();
    const [error, setError] = useState<string | null>(null);

    const { writeContractAsync } = useWriteContract();

    // Read tournament info
    const { data: tournamentInfoRaw, refetch: refetchTournamentInfo } = useReadContract({
        address: tournamentAddress,
        abi: SWISS_TOURNAMENT_ABI,
        functionName: 'getTournamentInfo',
        query: {
            enabled: !!tournamentAddress,
        },
    });

    // Read config (contains entryFee, startTime, maxPlayers, etc.)
    const { data: configRaw, refetch: refetchConfig } = useReadContract({
        address: tournamentAddress,
        abi: SWISS_TOURNAMENT_ABI,
        functionName: 'config',
        query: {
            enabled: !!tournamentAddress,
        },
    });

    // Read player info
    const { data: playerInfoRaw, refetch: refetchPlayerInfo } = useReadContract({
        address: tournamentAddress,
        abi: SWISS_TOURNAMENT_ABI,
        functionName: 'players',
        args: address ? [address] : undefined,
        query: {
            enabled: !!tournamentAddress && !!address,
        },
    });

    // Read player count
    const { data: playerCount, refetch: refetchPlayerCount } = useReadContract({
        address: tournamentAddress,
        abi: SWISS_TOURNAMENT_ABI,
        functionName: 'getPlayerCount',
        query: {
            enabled: !!tournamentAddress,
        },
    });

    // Read match count
    const { data: matchCount, refetch: refetchMatchCount } = useReadContract({
        address: tournamentAddress,
        abi: SWISS_TOURNAMENT_ABI,
        functionName: 'getMatchCount',
        query: {
            enabled: !!tournamentAddress,
        },
    });

    // Register player (public tournament, no passcode)
    // Supports both Swiss (registerPlayer) and SingleElimination (register) contracts
    const registerPlayer = useCallback(
        async () => {
            if (!tournamentAddress) {
                setError('Tournament address not provided');
                return null;
            }

            if (!address) {
                setError('Wallet not connected');
                return null;
            }

            try {
                setError(null);

                // RACE CONDITION FIX: Ensure config is loaded before proceeding
                // This prevents calling the wrong function on SingleElimination tournaments
                if (!configRaw) {
                    const errorMsg = 'Tournament config not loaded yet. Please wait and try again.';
                    console.error('❌', errorMsg);
                    setError(errorMsg);
                    return null;
                }

                // Use correct function based on tournament type
                // 1 = SingleElimination (uses register())
                // 0 = Swiss (uses registerPlayer())
                const tournamentType = Number(configRaw[0]);
                console.log('🎯 Detected tournament type:', tournamentType, tournamentType === 1 ? 'SingleElimination' : 'Swiss');

                if (tournamentType === 1) {
                    // SingleElimination
                    console.log('Calling register() for SingleElimination tournament...');
                    const hash = await writeContractAsync({
                        address: tournamentAddress,
                        abi: SWISS_TOURNAMENT_ABI,
                        functionName: 'register',
                        args: [],
                    });
                    console.log('✅ Player registration (SingleElimination) transaction sent:', hash);
                    return hash;
                } else {
                    // Swiss (default) or RoundRobin
                    console.log('Calling registerPlayer() for Swiss tournament...');
                    const hash = await writeContractAsync({
                        address: tournamentAddress,
                        abi: SWISS_TOURNAMENT_ABI,
                        functionName: 'registerPlayer',
                        args: [],
                    });
                    console.log('✅ Player registration (Swiss) transaction sent:', hash);
                    return hash;
                }
            } catch (err: unknown) {
                const errorMessage = err instanceof Error ? err.message : 'Failed to register player';
                console.error('Error registering player:', err);
                setError(errorMessage);
                return null;
            }
        },
        [tournamentAddress, address, writeContractAsync, configRaw]
    );

    // Register player with passcode (private tournament)
    // Supports both Swiss (registerPlayer) and SingleElimination (register) contracts
    // C-3 FIX: Accept raw bytes32 passcode directly (contract will hash it)
    const registerPlayerWithPasscode = useCallback(
        async (passcodeBytes: `0x${string}`) => {
            if (!tournamentAddress) {
                setError('Tournament address not provided');
                return null;
            }

            if (!address) {
                setError('Wallet not connected');
                return null;
            }

            try {
                setError(null);

                // RACE CONDITION FIX: Ensure config is loaded before proceeding
                if (!configRaw) {
                    const errorMsg = 'Tournament config not loaded yet. Please wait and try again.';
                    console.error('❌', errorMsg);
                    setError(errorMsg);
                    return null;
                }

                // Use correct function based on tournament type
                const tournamentType = Number(configRaw[0]);
                console.log('🎯 Detected tournament type:', tournamentType, tournamentType === 1 ? 'SingleElimination' : 'Swiss');

                if (tournamentType === 1) {
                    // SingleElimination
                    console.log('Calling register(passcode) for SingleElimination tournament...');
                    const hash = await writeContractAsync({
                        address: tournamentAddress,
                        abi: SWISS_TOURNAMENT_ABI,
                        functionName: 'register',
                        args: [passcodeBytes],
                    });
                    console.log('✅ Player registration with passcode (SingleElimination) transaction sent:', hash);
                    return hash;
                } else {
                    // Swiss (default)
                    console.log('Calling registerPlayer(passcode) for Swiss tournament...');
                    const hash = await writeContractAsync({
                        address: tournamentAddress,
                        abi: SWISS_TOURNAMENT_ABI,
                        functionName: 'registerPlayer',
                        args: [passcodeBytes],
                    });
                    console.log('✅ Player registration with passcode (Swiss) transaction sent:', hash);
                    return hash;
                }
            } catch (err: unknown) {
                const errorMessage = err instanceof Error ? err.message : 'Failed to register player';
                console.error('Error registering player:', err);
                setError(errorMessage);
                return null;
            }
        },
        [tournamentAddress, address, writeContractAsync, configRaw]
    );

    // Register game ID for a match
    const registerGameId = useCallback(
        async (matchIndex: number, gameId: `0x${string}`) => {
            if (!tournamentAddress) {
                setError('Tournament address not provided');
                return null;
            }

            try {
                setError(null);

                const hash = await writeContractAsync({
                    address: tournamentAddress,
                    abi: SWISS_TOURNAMENT_ABI,
                    functionName: 'registerGameId',
                    args: [BigInt(matchIndex), gameId],
                });

                console.log('Game ID registration transaction sent:', hash);
                return hash;
            } catch (err: unknown) {
                const errorMessage = err instanceof Error ? err.message : 'Failed to register game ID';
                console.error('Error registering game ID:', err);
                setError(errorMessage);
                return null;
            }
        },
        [tournamentAddress, writeContractAsync]
    );

    // Parse tournament info (merging with config data)
    let tournamentInfo: TournamentInfo | null = null;

    if (tournamentInfoRaw) {
        const rawType = configRaw ? Number(configRaw[0]) : 0;
        const rawRoundOrBracket = Number(tournamentInfoRaw[3]);

        tournamentInfo = {
            name: tournamentInfoRaw[0],
            state: tournamentInfoRaw[1] as TournamentState,
            registeredCount: Number(tournamentInfoRaw[2]),
            roundOrBracketSize: rawRoundOrBracket,
            // Logic to interpret the ambiguous field
            currentRound: rawType === 0 ? rawRoundOrBracket : undefined,
            bracketSize: rawType === 1 ? rawRoundOrBracket : undefined,
            vaultAddress: tournamentInfoRaw[4] as `0x${string}`,
            // Merge config data (array indices based on ABI order)
            // configRaw: [tournamentType, name, description, maxPlayers, registrationMode, entryFee, startTime, endTime, host, gameAddress, seedingMode, passcodeHash, autoStart, minPlayers, bracketSize]
            entryFee: configRaw ? configRaw[5] as bigint : 0n,
            startTime: configRaw ? configRaw[6] as bigint : 0n,
            maxPlayers: configRaw ? configRaw[3] as bigint : 0n,
            registrationMode: configRaw ? Number(configRaw[4]) : 0,
            host: configRaw ? configRaw[8] as `0x${string}` : '0x0000000000000000000000000000000000000000',
            tournamentType: rawType,
        };
    }

    // Parse player info
    const playerInfo: PlayerInfo | null = playerInfoRaw
        ? {
            score: Number(playerInfoRaw[0]),
            lastActiveRound: Number(playerInfoRaw[1]),
            registered: playerInfoRaw[2],
            withdrawn: playerInfoRaw[3],
        }
        : null;

    return {
        // Actions
        registerPlayer,
        registerPlayerWithPasscode,
        registerGameId,

        // Data
        tournamentInfo,
        playerInfo,
        playerCount: playerCount ? Number(playerCount) : 0,
        matchCount: matchCount ? Number(matchCount) : 0,

        // Refetch functions
        refetchTournamentInfo,
        refetchConfig,
        refetchPlayerInfo,
        refetchPlayerCount,
        refetchMatchCount,

        // Config loading state - important for callers to check before registration
        isConfigLoaded: !!configRaw,

        // Error state
        error,
    };
}

// Export the ABI for use in other components
export { SWISS_TOURNAMENT_ABI };
