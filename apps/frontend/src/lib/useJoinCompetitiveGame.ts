/**
 * High-level hook for joining competitive games with USDC approval flow
 * Handles: USDC approval → Contract joinGame → Backend notification
 */

import { useCallback, useState } from 'react';
import { useAccount } from 'wagmi';
import { useJoinGame, useTransactionConfirmation, parseUSDC } from './contracts/useEscrowV4';
import { useUSDCApproval } from './useUSDCApproval';
import { useExistingSocket } from './useSocket';

interface JoinCompetitiveGameParams {
    gameId: string;
    stakeUSDC: number; // USDC amount required to join
}

export function useJoinCompetitiveGame() {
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
        joinGame: joinGameOnChain,
        hash: joinGameHash,
        isPending: isJoiningGame,
    } = useJoinGame();

    const { isLoading: isWaitingForJoin, isSuccess: isGameJoinedOnChain } =
        useTransactionConfirmation(joinGameHash);

    const [error, setError] = useState<string | null>(null);
    const [step, setStep] = useState<'idle' | 'approving' | 'joining' | 'notifying' | 'complete'>('idle');

    /**
     * Main function to join a competitive game  
     * This orchestrates the entire flow: approval → contract → backend
     */
    const joinCompetitiveGame = useCallback(
        async (params: JoinCompetitiveGameParams) => {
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
                    // Wait for approval confirmation
                    return;
                }

                // Step 2: Join game on contract
                setStep('joining');
                joinGameOnChain(BigInt(params.gameId));

                // Wait for transaction confirmation is handled by the hook
            } catch (err) {
                console.error('Error joining competitive game:', err);
                setError(err instanceof Error ? err.message : 'Failed to join game');
                setStep('idle');
            }
        },
        [address, socket, needsApproval, approve, joinGameOnChain, refetchAllowance]
    );

    // Effect: After approval confirmed, continue to joining
    useCallback(() => {
        if (isApprovalConfirmed && step === 'approving' && currentGameId) {
            setStep('joining');
            joinGameOnChain(BigInt(currentGameId));
        }
    }, [isApprovalConfirmed, step, currentGameId, joinGameOnChain]);

    // Effect: After joined on-chain, notify backend
    useCallback(() => {
        if (isGameJoinedOnChain && step === 'joining' && currentGameId && socket && joinGameHash) {
            setStep('notifying');

            // Notify backend that player joined the game
            socket.emit('game_joined_on_chain', {
                game_id: currentGameId,
                tx_hash: joinGameHash,
            });

            setStep('complete');
            setCurrentGameId(null);
        }
    }, [isGameJoinedOnChain, step, currentGameId, socket, joinGameHash]);

    const isProcessing =
        isApproving ||
        isApprovingConfirming ||
        isJoiningGame ||
        isWaitingForJoin ||
        step === 'notifying';

    return {
        joinCompetitiveGame,

        // State
        step,
        isProcessing,
        needsApproval,

        // Individual step states
        isApproving: isApproving || isApprovingConfirming,
        isJoining: isJoiningGame || isWaitingForJoin,
        isComplete: step === 'complete',

        // Errors
        error: error || (approvalError ? approvalError.message : null),

        // Transaction hashes
        joinGameHash,
    };
}
