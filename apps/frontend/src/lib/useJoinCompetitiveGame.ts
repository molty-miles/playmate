/**
 * High-level hook for joining competitive games with USDC approval flow
 * Handles: USDC approval → Contract joinGame → Backend notification
 */

import { useCallback, useState, useEffect, useRef } from 'react';
import { useAccount } from 'wagmi';
import { useJoinGame, useTransactionConfirmation, parseUSDC } from './contracts/useEscrowV4';
import { useUSDCApproval } from './useUSDCApproval';
import { useExistingSocket } from './useSocket';

interface JoinCompetitiveGameParams {
    backendGameId: string; // Backend game ID for server notifications
    contractGameId: string; // Contract game ID (from backend)
    stakeUSDC: number; // USDC amount required to join
    inviteCode?: string; // Invite code used to join (if applicable)
}

export function useJoinCompetitiveGame() {
    const { address } = useAccount();
    const { socket } = useExistingSocket();

    const [contractGameId, setContractGameId] = useState<string | null>(null);
    const [backendGameId, setBackendGameId] = useState<string | null>(null);
    const [stakeAmount, setStakeAmount] = useState<number>(0);
    const [gameParams, setGameParams] = useState<JoinCompetitiveGameParams | null>(null);
    const [txHash, setTxHash] = useState<`0x${string}` | undefined>(undefined);

    // Use ref to track if we've already notified backend to prevent duplicate emissions
    const hasNotifiedBackendRef = useRef<boolean>(false);
    const notificationAttemptCountRef = useRef<number>(0);
    const MAX_NOTIFICATION_ATTEMPTS = 3;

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
        isPending: isJoiningGame,
    } = useJoinGame();

    const { isLoading: isWaitingForJoin, isSuccess: isGameJoinedOnChain, isError: isGameJoinError, error: gameJoinError } =
        useTransactionConfirmation(txHash);

    const [error, setError] = useState<string | null>(null);
    const [step, setStep] = useState<'idle' | 'approving' | 'joining' | 'notifying' | 'complete'>('idle');

    // Define proceedToJoinGame first so it can be used in useEffect dependencies
    const proceedToJoinGame = useCallback(async () => {
        if (!gameParams || !contractGameId) return;
        setStep('joining');
        try {
            const hash = await joinGameOnChain(BigInt(contractGameId));
            console.log('✅ Game join transaction sent:', hash);
            setTxHash(hash);
        } catch (err: any) {
            console.error('❌ Error joining game on-chain:', err);
            
            // Check if user rejected the transaction
            const errorMessage = err.message || '';
            const isUserRejection = errorMessage.toLowerCase().includes('user rejected') ||
                                   errorMessage.toLowerCase().includes('user denied');
            
            if (isUserRejection) {
                setError('Transaction cancelled by user');
            } else {
                setError(err.message || 'Failed to join game on-chain');
            }
            
            // Reset all state to stop auto-retry loop
            setStep('idle');
            setContractGameId(null);
            setBackendGameId(null);
            setGameParams(null);
            setTxHash(undefined);
            hasNotifiedBackendRef.current = false;
            notificationAttemptCountRef.current = 0;
        }
    }, [gameParams, contractGameId, joinGameOnChain]);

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
                setBackendGameId(params.backendGameId);
                setContractGameId(params.contractGameId);
                setStakeAmount(params.stakeUSDC);
                setGameParams(params);
                setTxHash(undefined);
                hasNotifiedBackendRef.current = false;
                notificationAttemptCountRef.current = 0;

                // Refetch allowance to ensure we have the latest value
                await refetchAllowance();
                setStep('idle'); // Reset step to allow effect to trigger
            } catch (err) {
                console.error('❌ Error joining competitive game:', err);
                setError(err instanceof Error ? err.message : 'Failed to join game');
                setStep('idle');
            }
        },
        [address, socket, refetchAllowance]
    );

    // Effect: Check approval and decide next step after initial setup
    useEffect(() => {
        if (!gameParams || !contractGameId) return;
        if (step !== 'idle') return;

        console.log('🔍 Checking USDC approval for join...', { needsApproval });

        if (needsApproval) {
            setStep('approving');
            approve();
        } else {
            // No approval needed, proceed directly to joining
            proceedToJoinGame();
        }
    }, [gameParams, contractGameId, needsApproval, step, approve, proceedToJoinGame]);

    // Effect: After approval confirmed, continue to joining
    useEffect(() => {
        if (isApprovalConfirmed && step === 'approving') {
            console.log('✅ USDC approval confirmed for join');
            proceedToJoinGame();
        }
    }, [isApprovalConfirmed, step, proceedToJoinGame]);

    // Effect: Handle transaction errors
    useEffect(() => {
        if (isGameJoinError && gameJoinError && step === 'joining') {
            console.error('❌ Game join transaction failed:', gameJoinError);
            
            // Check if it's an execution revert error
            const errorMessage = gameJoinError.message || 'Unknown error';
            const isExecutionRevert = errorMessage.toLowerCase().includes('execution reverted');
            
            if (isExecutionRevert) {
                setError(
                    'Transaction failed - the game may not be available. Please try joining another game.'
                );
            } else {
                setError(`Transaction failed: ${errorMessage}`);
            }
            
            // CRITICAL: Reset ALL state to prevent retry loop
            setStep('idle');
            setTxHash(undefined);
            setContractGameId(null);
            setBackendGameId(null);
            setGameParams(null);
            hasNotifiedBackendRef.current = false;
            notificationAttemptCountRef.current = 0;
        }
    }, [isGameJoinError, gameJoinError, step]);

    // Effect: Debug logging for transaction status changes
    useEffect(() => {
        if (!txHash) return;
        
        console.log('🔍 Join transaction status update:', {
            txHash,
            step,
            isWaitingForJoin,
            isGameJoinedOnChain,
            isGameJoinError,
            hasNotifiedBackend: hasNotifiedBackendRef.current,
            backendGameId,
            hasSocket: !!socket,
        });

        // Log specific state transitions
        if (isWaitingForJoin && !isGameJoinedOnChain) {
            console.log('⏳ Waiting for join transaction confirmation...');
        }
        if (isGameJoinedOnChain && !hasNotifiedBackendRef.current) {
            console.log('✅ Join transaction confirmed! Ready to notify backend...');
        }
    }, [txHash, step, isWaitingForJoin, isGameJoinedOnChain, isGameJoinError, backendGameId, socket]);

    // Effect: Timeout handler for transaction confirmation
    useEffect(() => {
        if (!txHash || !isWaitingForJoin || isGameJoinedOnChain) return;

        console.log('⏰ Setting join transaction timeout timer (90 seconds)');
        
        // Set a timeout for transaction confirmation (90 seconds)
        const timeoutId = setTimeout(() => {
            if (!isGameJoinedOnChain && step === 'joining') {
                console.warn('⚠️ Join transaction confirmation timeout - transaction may still be pending');
                setError(
                    'Transaction is taking longer than expected. Please check your wallet or block explorer for status.'
                );
                // Don't reset step to allow retry
            }
        }, 90_000); // 90 seconds

        return () => {
            clearTimeout(timeoutId);
        };
    }, [txHash, isWaitingForJoin, isGameJoinedOnChain, step]);

    // Effect: After joined on-chain, notify backend with retry logic
    useEffect(() => {
        // Guard: Only proceed if transaction is confirmed and we're in the joining step
        if (!isGameJoinedOnChain || step !== 'joining') return;
        
        // Guard: Ensure we have all required data
        if (!socket || !backendGameId || !txHash || !contractGameId) {
            console.error('❌ Missing required data for backend notification:', {
                hasSocket: !!socket,
                backendGameId,
                txHash,
                contractGameId,
            });
            return;
        }

        // Guard: Prevent duplicate notifications
        if (hasNotifiedBackendRef.current) {
            console.log('⏭️ Backend already notified, skipping duplicate emission');
            return;
        }

        // Notify backend with retry logic
        const notifyBackend = async () => {
            try {
                console.log('✅ Game joined on-chain, notifying backend...', {
                    game_id: backendGameId,
                    tx_hash: txHash,
                    attempt: notificationAttemptCountRef.current + 1,
                });

                setStep('notifying');

                // Notify backend that game was joined on-chain
                socket.emit('game_joined_on_chain', {
                    game_id: backendGameId,
                    tx_hash: txHash,
                    contract_game_id: contractGameId,
                });

                // If there's an invite code, also emit join_game
                const normalizedInvite = gameParams?.inviteCode?.toUpperCase();
                if (normalizedInvite) {
                    console.log('📤 Emitting join_game with invite code:', normalizedInvite);
                    socket.emit('join_game', {
                        invite_code: normalizedInvite,
                    });
                }

                // Mark as notified
                hasNotifiedBackendRef.current = true;
                notificationAttemptCountRef.current++;

                console.log('📤 Successfully emitted game_joined_on_chain to backend:', {
                    game_id: backendGameId,
                    tx_hash: txHash,
                });

                setStep('complete');
            } catch (err: any) {
                console.error('❌ Error notifying backend:', err);
                
                // Retry logic
                if (notificationAttemptCountRef.current < MAX_NOTIFICATION_ATTEMPTS) {
                    notificationAttemptCountRef.current++;
                    console.log(`🔄 Retrying backend notification (attempt ${notificationAttemptCountRef.current}/${MAX_NOTIFICATION_ATTEMPTS})...`);
                    
                    // Retry after a short delay with exponential backoff
                    setTimeout(() => {
                        if (!hasNotifiedBackendRef.current && socket && contractGameId) {
                            socket.emit('game_joined_on_chain', {
                                game_id: backendGameId,
                                tx_hash: txHash,
                                contract_game_id: contractGameId,
                            });

                            const normalizedInvite = gameParams?.inviteCode?.toUpperCase();
                            if (normalizedInvite) {
                                socket.emit('join_game', {
                                    invite_code: normalizedInvite,
                                });
                            }

                            hasNotifiedBackendRef.current = true;
                            setStep('complete');
                        }
                    }, 1000 * notificationAttemptCountRef.current); // Exponential backoff
                } else {
                    setError('Failed to notify backend after multiple attempts. Please refresh and try again.');
                    setStep('idle');
                }
            }
        };

        notifyBackend();
    }, [isGameJoinedOnChain, step, socket, backendGameId, txHash, gameParams]);

    const isProcessing =
        isApproving ||
        isApprovingConfirming ||
        isJoiningGame ||
        isWaitingForJoin ||
        step === 'notifying';

    // Function to reset state and allow user to try again
    const resetGameJoin = useCallback(() => {
        console.log('🔄 Resetting game join state');
        setError(null);
        setContractGameId(null);
        setBackendGameId(null);
        setStakeAmount(0);
        setGameParams(null);
        setStep('idle');
        setTxHash(undefined);
        hasNotifiedBackendRef.current = false;
        notificationAttemptCountRef.current = 0;
    }, []);

    return {
        joinCompetitiveGame,
        resetGameJoin,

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
        joinGameHash: txHash,
    };
}
