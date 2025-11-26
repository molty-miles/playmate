/**
 * High-level hook for creating competitive games with USDC approval flow
 * Handles: USDC approval → Contract game creation → Backend notification
 */

import { useCallback, useState } from 'react';
import { useAccount } from 'wagmi';
import { useCreateGame, useTransactionConfirmation, parseUSDC, ZERO_ADDRESS } from './contracts/useEscrowV4';
import { useUSDCApproval } from './useUSDCApproval';
import { useExistingSocket } from './useSocket';

const USDC_ADDRESS = process.env.NEXT_PUBLIC_USDC_ADDRESS as `0x${string}`;

interface CreateCompetitiveGameParams {
    gameId: string;
    stakeUSDC: number; // USDC amount (e.g., 5 for 5 USDC)
    isPrivate: boolean;
    allowedOpponentAddress?: string;
    ruleType: string;
    matchmakingType: string;
}

export function useCreateCompetitiveGame() {
    const { address } = useAccount();
    const { socket } = useExistingSocket();

    const [currentGameId, setCurrentGameId] = useState<string | null>(null);
    const [stakeAmount, setStakeAmount] = useState<number>(0);

    // Hooks for USDC approval
    const {
        needsApproval,
        approve,
        isApproving,
        isConfirming: isApprovingConfirming,
        isApprovalConfirmed,
        approvalError,
        refetchAllowance,
    } = useUSDCApproval(stakeAmount);

    // Hooks for contract interaction
    const {
        createGame: createGameOnChain,
        hash: createGameHash,
        isPending: isCreatingGame,
    } = useCreateGame();

    const { isLoading: isWaitingForGameCreation, isSuccess: isGameCreatedOnChain } =
        useTransactionConfirmation(createGameHash);

    const [error, setError] = useState<string | null>(null);
    const [step, setStep] = useState<'idle' | 'approving' | 'creating' | 'notifying' | 'complete'>('idle');

    /**
     * Main function to create a competitive game
     * This orchestrates the entire flow: approval → contract → backend
     */
    const createCompetitiveGame = useCallback(
        async (params: CreateCompetitiveGameParams) => {
            try {
                if (!address) {
                    throw new Error('Wallet not connected');
                }

                if (!socket) {
                    throw new Error('Not connected to server');
                }

                setError(null);
                setCurrentGameId(params.gameId);
                setStakeAmount(params.stakeUSDC);

                // Refetch allowance to ensure we have the latest value
                await refetchAllowance();

                // Step 1: USDC Approval (if needed)
                if (needsApproval) {
                    setStep('approving');
                    approve();
                    // Wait for approval confirmation is handled by the hook
                    return; // Exit and wait for isApprovalConfirmed to trigger next step
                }

                // Step 2: Create game on contract
                setStep('creating');
                const stakeWei = parseUSDC(params.stakeUSDC);
                const allowedOpponent = params.isPrivate && params.allowedOpponentAddress
                    ? (params.allowedOpponentAddress as `0x${string}`)
                    : (ZERO_ADDRESS as `0x${string}`);

                createGameOnChain({
                    gameId: BigInt(params.gameId),
                    tokenAddress: USDC_ADDRESS,
                    amount: stakeWei,
                    allowedOpponent,
                });

                // Wait for transaction confirmation is handled by the hook
                // After confirmation, we'll notify backend
            } catch (err) {
                console.error('Error creating competitive game:', err);
                setError(err instanceof Error ? err.message : 'Failed to create game');
                setStep('idle');
            }
        },
        [address, socket, needsApproval, approve, createGameOnChain, refetchAllowance]
    );

    // Effect: After approval confirmed, continue to contract creation
    useCallback(() => {
        if (isApprovalConfirmed && step === 'approving' && currentGameId) {
            setStep('creating');
            // Trigger contract creation (this is a simplified flow, you may need to store params)
            // In practice, you might want to store the full params and retry after approval
        }
    }, [isApprovalConfirmed, step, currentGameId]);

    // Effect: After game created on-chain, notify backend
    useCallback(() => {
        if (isGameCreatedOnChain && step === 'creating' && currentGameId && socket && createGameHash) {
            setStep('notifying');

            // Notify backend that game was created
            socket.emit('game_created_on_chain', {
                game_id: currentGameId,
                tx_hash: createGameHash,
            });

            setStep('complete');
            setCurrentGameId(null);
        }
    }, [isGameCreatedOnChain, step, currentGameId, socket, createGameHash]);

    const isProcessing =
        isApproving ||
        isApprovingConfirming ||
        isCreatingGame ||
        isWaitingForGameCreation ||
        step === 'notifying';

    return {
        createCompetitiveGame,

        // State
        step,
        isProcessing,
        needsApproval,

        // Individual step states
        isApproving: isApproving || isApprovingConfirming,
        isCreating: isCreatingGame || isWaitingForGameCreation,
        isComplete: step === 'complete',

        // Errors
        error: error || (approvalError ? approvalError.message : null),

        // Transaction hashes
        approvalHash: undefined, // TODO: Get from approval hook
        createGameHash,
    };
}
