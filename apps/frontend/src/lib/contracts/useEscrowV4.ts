/**
 * Wagmi hooks for CheckersEscrowV4 contract interaction
 * Updated for V4 with nonce-based game IDs
 */

import { useReadContract, useWriteContract, useWaitForTransactionReceipt, useChainId } from 'wagmi';
import { CHECKERS_ESCROW_V4_ABI, ESCROW_CONTRACT_ADDRESSES, type ContractGame } from './escrowV4';
import { parseUnits } from 'viem';

/**
 * Get the escrow contract address for the current chain
 */
export function useEscrowAddress() {
    const chainId = useChainId();
    return ESCROW_CONTRACT_ADDRESSES[chainId as keyof typeof ESCROW_CONTRACT_ADDRESSES] || ESCROW_CONTRACT_ADDRESSES[84532];
}

// ═══════════════════════════════════════════════════════════════════════════
// READ HOOKS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get game details from contract
 */
export function useGameDetails(gameId: bigint | undefined) {
    const address = useEscrowAddress();

    return useReadContract({
        address: address as `0x${string}`,
        abi: CHECKERS_ESCROW_V4_ABI,
        functionName: 'getGame',
        args: gameId !== undefined ? [gameId] : undefined,
        query: {
            enabled: gameId !== undefined,
        },
    });
}

/**
 * Check if a game is private
 */
export function useIsPrivateGame(gameId: bigint | undefined) {
    const address = useEscrowAddress();

    return useReadContract({
        address: address as `0x${string}`,
        abi: CHECKERS_ESCROW_V4_ABI,
        functionName: 'isPrivateGame',
        args: gameId !== undefined ? [gameId] : undefined,
        query: {
            enabled: gameId !== undefined,
        },
    });
}

/**
 * Check if an address can join a game
 */
export function useCanJoinGame(gameId: bigint | undefined, playerAddress: `0x${string}` | undefined) {
    const address = useEscrowAddress();

    return useReadContract({
        address: address as `0x${string}`,
        abi: CHECKERS_ESCROW_V4_ABI,
        functionName: 'canJoinGame',
        args: gameId !== undefined && playerAddress ? [gameId, playerAddress] : undefined,
        query: {
            enabled: gameId !== undefined && !!playerAddress,
        },
    });
}

/**
 * Check if a game can be timed out
 */
export function useCanTimeout(gameId: bigint | undefined) {
    const address = useEscrowAddress();

    return useReadContract({
        address: address as `0x${string}`,
        abi: CHECKERS_ESCROW_V4_ABI,
        functionName: 'canTimeout',
        args: gameId !== undefined ? [gameId] : undefined,
        query: {
            enabled: gameId !== undefined,
        },
    });
}

/**
 * Get time until timeout is available (in seconds)
 */
export function useTimeUntilTimeout(gameId: bigint | undefined) {
    const address = useEscrowAddress();

    return useReadContract({
        address: address as `0x${string}`,
        abi: CHECKERS_ESCROW_V4_ABI,
        functionName: 'timeUntilTimeout',
        args: gameId !== undefined ? [gameId] : undefined,
        query: {
            enabled: gameId !== undefined,
            refetchInterval: 30000, // Refetch every 30 seconds
        },
    });
}

/**
 * Get the current game nonce (next game ID that will be assigned)
 */
export function useGameNonce() {
    const address = useEscrowAddress();

    return useReadContract({
        address: address as `0x${string}`,
        abi: CHECKERS_ESCROW_V4_ABI,
        functionName: 'gameNonce',
    });
}

// ═══════════════════════════════════════════════════════════════════════════
// WRITE HOOKS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Hook for creating a game (V4 with nonce-based game IDs)
 * 
 * NOTE: The contract now auto-generates game IDs using a global nonce.
 * You no longer need to provide a game ID - the contract returns it.
 * 
 * To get the generated game ID, listen to the GameCreated event or
 * read the transaction receipt logs.
 * 
 * @example
 * const { createGame, isPending } = useCreateGame();
 * 
 * // Create public game
 * const hash = await createGame({
 *   tokenAddress: '0x...',
 *   amount: parseUnits('10', 6), // 10 USDC
 *   allowedOpponent: '0x0000000000000000000000000000000000000000', // Public
 * });
 * 
 * // Create private game
 * const hash = await createGame({
 *   tokenAddress: '0x...',
 *   amount: parseUnits('10', 6),
 *   allowedOpponent: '0x123...', // Specific opponent
 * });
 */
export function useCreateGame() {
    const address = useEscrowAddress();
    const { writeContractAsync, data: hash, ...rest } = useWriteContract();

    const createGame = async ({
        tokenAddress,
        amount,
        allowedOpponent,
    }: {
        tokenAddress: `0x${string}`;
        amount: bigint;
        allowedOpponent: `0x${string}`;
    }) => {
        const txHash = await writeContractAsync({
            address: address as `0x${string}`,
            abi: CHECKERS_ESCROW_V4_ABI,
            functionName: 'createGame',
            args: [tokenAddress, amount, allowedOpponent],
        });
        
        return txHash;
    };

    return {
        createGame,
        writeContractAsync,
        hash,
        ...rest,
    };
}

/**
 * Hook for joining a game
 */
export function useJoinGame() {
    const address = useEscrowAddress();
    const { writeContractAsync, data: hash, ...rest } = useWriteContract();

    const joinGame = async (gameId: bigint) => {
        return await writeContractAsync({
            address: address as `0x${string}`,
            abi: CHECKERS_ESCROW_V4_ABI,
            functionName: 'joinGame',
            args: [gameId],
        });
    };

    return {
        joinGame,
        writeContractAsync,
        hash,
        ...rest,
    };
}

/**
 * Hook for cancelling a game
 */
export function useCancelGame() {
    const address = useEscrowAddress();
    const { writeContractAsync, data: hash, ...rest } = useWriteContract();

    const cancelGame = async (gameId: bigint) => {
        return await writeContractAsync({
            address: address as `0x${string}`,
            abi: CHECKERS_ESCROW_V4_ABI,
            functionName: 'cancelGame',
            args: [gameId],
        });
    };

    return {
        cancelGame,
        writeContractAsync,
        hash,
        ...rest,
    };
}

/**
 * Hook for settling a game with backend signature
 */
export function useSettleGame() {
    const address = useEscrowAddress();
    const { writeContractAsync, data: hash, ...rest } = useWriteContract();

    const settleGame = async ({
        gameId,
        outcome,
        deadline,
        signature,
    }: {
        gameId: bigint;
        outcome: number;
        deadline: bigint;
        signature: `0x${string}`;
    }) => {
        return await writeContractAsync({
            address: address as `0x${string}`,
            abi: CHECKERS_ESCROW_V4_ABI,
            functionName: 'settleGame',
            args: [gameId, outcome, deadline, signature],
        });
    };

    return {
        settleGame,
        writeContractAsync,
        hash,
        ...rest,
    };
}

/**
 * Hook for claiming timeout refund
 */
export function useClaimTimeout() {
    const address = useEscrowAddress();
    const { writeContractAsync, data: hash, ...rest } = useWriteContract();

    const claimTimeout = async (gameId: bigint) => {
        return await writeContractAsync({
            address: address as `0x${string}`,
            abi: CHECKERS_ESCROW_V4_ABI,
            functionName: 'claimTimeout',
            args: [gameId],
        });
    };

    return {
        claimTimeout,
        writeContractAsync,
        hash,
        ...rest,
    };
}

// ═══════════════════════════════════════════════════════════════════════════
// TRANSACTION CONFIRMATION HOOK
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Hook to wait for transaction confirmation
 */
export function useTransactionConfirmation(txHash: `0x${string}` | undefined) {
    return useWaitForTransactionReceipt({
        hash: txHash,
        confirmations: 1,
        query: {
            enabled: !!txHash,
        },
    });
}

// ═══════════════════════════════════════════════════════════════════════════
// UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Parse USDC amount to wei (6 decimals)
 */
export function parseUSDC(amount: number): bigint {
    return parseUnits(amount.toString(), 6);
}

/**
 * Format USDC amount from wei to human-readable
 */
export function formatUSDC(amount: bigint): string {
    return (Number(amount) / 1_000_000).toFixed(2);
}

/**
 * Zero address constant
 */
export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
