/**
 * High-level hook for creating competitive games with USDC approval flow
 * 
 * CORRECT FLOW:
 * 1. Backend creates DB record and generates contract_game_id
 * 2. Frontend receives game_created event with contract_game_id
 * 3. Frontend checks USDC approval - if needed, trigger approval transaction
 * 4. Once approved, create game on-chain using backend's contract_game_id
 * 5. Notify backend via game_created_on_chain socket event
 */

import { useCallback, useState, useEffect, useRef } from 'react';
import { useAccount } from 'wagmi';
import { useCreateGame, useTransactionConfirmation, parseUSDC, ZERO_ADDRESS } from './contracts/useEscrowV4';
import { useUSDCApproval } from './useUSDCApproval';
import { useExistingSocket } from './useSocket';
import { MatchmakingType, RuleType, GameMode, type Game } from '@onchain-checkers/shared-types';

const USDC_ADDRESS = process.env.NEXT_PUBLIC_USDC_ADDRESS as `0x${string}`;

interface CreateCompetitiveGameParams {
    stakeUSDC: number; // USDC amount (e.g., 5 for 5 USDC)
    isPrivate: boolean;
    allowedOpponentAddress?: string;
    ruleType: RuleType;
    matchmakingType: MatchmakingType;
}

type BackendGameCreatedData = Game;

export function useCreateCompetitiveGame() {
    const { address } = useAccount();
    const { socket } = useExistingSocket();

    const [contractGameId, setContractGameId] = useState<bigint | null>(null);
    const [backendGameId, setBackendGameId] = useState<string | null>(null);
    const [stakeAmount, setStakeAmount] = useState<number>(0);
    const [gameParams, setGameParams] = useState<CreateCompetitiveGameParams | null>(null);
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
        createGame: createGameOnChain,
        isPending: isCreatingGame,
    } = useCreateGame();

    const { isLoading: isWaitingForGameCreation, isSuccess: isGameCreatedOnChain, isError: isGameCreationError, error: gameCreationError } =
        useTransactionConfirmation(txHash);

    const [error, setError] = useState<string | null>(null);
    const [step, setStep] = useState<
        'idle' | 'requesting_backend' | 'approving' | 'creating' | 'notifying' | 'complete'
    >('idle');

    // Define proceedToCreateGame first so it can be used in useEffect dependencies
    const proceedToCreateGame = useCallback(async () => {
        if (!gameParams || !contractGameId) return;

        console.log('🎮 Creating game on-chain with contract_game_id:', contractGameId.toString());
        setStep('creating');
        const stakeWei = parseUSDC(gameParams.stakeUSDC);
        const allowedOpponent = gameParams.isPrivate && gameParams.allowedOpponentAddress
            ? (gameParams.allowedOpponentAddress as `0x${string}`)
            : (ZERO_ADDRESS as `0x${string}`);

        try {
            const hash = await createGameOnChain({
                gameId: contractGameId,
                tokenAddress: USDC_ADDRESS,
                amount: stakeWei,
                allowedOpponent,
            });
            console.log('✅ Game creation transaction sent:', hash);
            setTxHash(hash);
        } catch (err: any) {
            console.error('❌ Error creating game on-chain:', err);
            
            // Check if user rejected the transaction
            const errorMessage = err.message || '';
            const isUserRejection = errorMessage.toLowerCase().includes('user rejected') ||
                                   errorMessage.toLowerCase().includes('user denied');
            
            if (isUserRejection) {
                setError('Transaction cancelled by user');
            } else {
                setError(err.message || 'Failed to create game on-chain');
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
    }, [gameParams, contractGameId, createGameOnChain]);

    /**
     * Main function to create a competitive game
     * User provides game parameters, flow handles backend → approval → contract → notification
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

                // Reset all state for new game creation
                setError(null);
                setContractGameId(null);
                setBackendGameId(null);
                setStakeAmount(params.stakeUSDC);
                setGameParams(params);
                setStep('requesting_backend');
                setTxHash(undefined);
                hasNotifiedBackendRef.current = false;
                notificationAttemptCountRef.current = 0;

                console.log('📤 Requesting backend to create game...');

                // Emit create_game to backend - backend will generate contract_game_id
                const stakeInSmallestUnit = (params.stakeUSDC * 1_000_000).toString();
                socket.emit('create_game', {
                    rule_type: params.ruleType,
                    stake: stakeInSmallestUnit,
                    matchmaking_type: params.matchmakingType,
                    game_mode: GameMode.COMPETITIVE,
                });

                // Backend will respond with game_created event containing contract_game_id
                // The useEffect below will handle the response
            } catch (err) {
                console.error('❌ Error creating competitive game:', err);
                setError(err instanceof Error ? err.message : 'Failed to create game');
                setStep('idle');
            }
        },
        [address, socket]
    );

    // Effect: Listen for game_created from backend
    useEffect(() => {
        if (!socket || !gameParams || step !== 'requesting_backend') return;

        const handleGameCreated = async (game: BackendGameCreatedData) => {
            console.log('📨 Received game_created from backend:', game);

            if (!game.contract_game_id) {
                setError('Backend did not provide contract_game_id');
                setStep('idle');
                return;
            }

            setBackendGameId(game.id);
            setContractGameId(BigInt(game.contract_game_id));

            // Refetch allowance to ensure we have the latest value
            try {
                await refetchAllowance();
            } catch (refetchError) {
                console.error('⚠️ Failed to refetch allowance', refetchError);
            }

            // Move to next step - the approval check effect will trigger
            setStep('idle'); // Will trigger approval check
        };

        const handleError = (errorData: any) => {
            console.error('❌ Backend error:', errorData);
            setError(errorData.message || 'Failed to create game on backend');
            setContractGameId(null);
            setBackendGameId(null);
            setStep('idle');
        };

        socket.on('game_created', handleGameCreated);
        socket.on('error', handleError);

        return () => {
            socket.off('game_created', handleGameCreated);
            socket.off('error', handleError);
        };
    }, [socket, gameParams, step, refetchAllowance]);

    // Effect: Check approval and decide next step after backend responds
    useEffect(() => {
        if (!gameParams || !contractGameId || step !== 'idle') return;
        if (!backendGameId) return; // Must have backend game ID

        console.log('🔍 Checking USDC approval...', { needsApproval });

        if (needsApproval) {
            setStep('approving');
            approve();
        } else {
            // No approval needed, proceed directly to creating
            proceedToCreateGame();
        }
    }, [gameParams, contractGameId, backendGameId, needsApproval, step, approve, proceedToCreateGame]);

    // Effect: After approval confirmed, continue to contract creation
    useEffect(() => {
        if (isApprovalConfirmed && step === 'approving') {
            console.log('✅ USDC approval confirmed');
            proceedToCreateGame();
        }
    }, [isApprovalConfirmed, step, proceedToCreateGame]);

    // Effect: Handle transaction errors
    useEffect(() => {
        if (isGameCreationError && gameCreationError && step === 'creating') {
            console.error('❌ Game creation transaction failed:', gameCreationError);
            
            // Check if it's an execution revert error (likely game ID collision)
            const errorMessage = gameCreationError.message || 'Unknown error';
            const isExecutionRevert = errorMessage.toLowerCase().includes('execution reverted');
            
            if (isExecutionRevert) {
                setError(
                    'Transaction failed - the game may already exist on-chain. Please try creating a new game.'
                );
            } else {
                setError(`Transaction failed: ${errorMessage}`);
            }
            
            // CRITICAL: Reset ALL state to prevent retry loop with same contract_game_id
            setStep('idle');
            setTxHash(undefined);
            setContractGameId(null);
            setBackendGameId(null);
            setGameParams(null);
            hasNotifiedBackendRef.current = false;
            notificationAttemptCountRef.current = 0;
        }
    }, [isGameCreationError, gameCreationError, step]);

    // Effect: Debug logging for transaction status changes
    useEffect(() => {
        if (!txHash) return;
        
        console.log('🔍 Transaction status update:', {
            txHash,
            step,
            isWaitingForGameCreation,
            isGameCreatedOnChain,
            isGameCreationError,
            hasNotifiedBackend: hasNotifiedBackendRef.current,
            backendGameId,
            hasSocket: !!socket,
        });

        // Log specific state transitions
        if (isWaitingForGameCreation && !isGameCreatedOnChain) {
            console.log('⏳ Waiting for transaction confirmation...');
        }
        if (isGameCreatedOnChain && !hasNotifiedBackendRef.current) {
            console.log('✅ Transaction confirmed! Ready to notify backend...');
        }
    }, [txHash, step, isWaitingForGameCreation, isGameCreatedOnChain, isGameCreationError, backendGameId, socket]);

    // Effect: Timeout handler for transaction confirmation
    useEffect(() => {
        if (!txHash || !isWaitingForGameCreation || isGameCreatedOnChain) return;

        console.log('⏰ Setting transaction timeout timer (90 seconds)');
        
        // Set a timeout for transaction confirmation (90 seconds)
        const timeoutId = setTimeout(() => {
            if (!isGameCreatedOnChain && step === 'creating') {
                console.warn('⚠️ Transaction confirmation timeout - transaction may still be pending');
                setError(
                    'Transaction is taking longer than expected. Please check your wallet or block explorer for status.'
                );
                // Don't reset step to allow retry
            }
        }, 90_000); // 90 seconds

        return () => {
            clearTimeout(timeoutId);
        };
    }, [txHash, isWaitingForGameCreation, isGameCreatedOnChain, step]);

    // Effect: After game created on-chain, notify backend with retry logic
    useEffect(() => {
        // Guard: Only proceed if transaction is confirmed and we're in the creating step
        if (!isGameCreatedOnChain || step !== 'creating') return;
        
        // Guard: Ensure we have all required data
        if (!socket || !backendGameId || !txHash) {
            console.error('❌ Missing required data for backend notification:', {
                hasSocket: !!socket,
                backendGameId,
                txHash,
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
                console.log('✅ Game created on-chain, notifying backend...', {
                    game_id: backendGameId,
                    tx_hash: txHash,
                    attempt: notificationAttemptCountRef.current + 1,
                });

                setStep('notifying');

                // Emit the event to backend
                socket.emit('game_created_on_chain', {
                    game_id: backendGameId,
                    tx_hash: txHash,
                });

                // Mark as notified
                hasNotifiedBackendRef.current = true;
                notificationAttemptCountRef.current++;

                console.log('📤 Successfully emitted game_created_on_chain to backend:', {
                    game_id: backendGameId,
                    tx_hash: txHash,
                });

                // Mark as complete
                setStep('complete');
            } catch (err: any) {
                console.error('❌ Error notifying backend:', err);
                
                // Retry logic
                if (notificationAttemptCountRef.current < MAX_NOTIFICATION_ATTEMPTS) {
                    notificationAttemptCountRef.current++;
                    console.log(`🔄 Retrying backend notification (attempt ${notificationAttemptCountRef.current}/${MAX_NOTIFICATION_ATTEMPTS})...`);
                    
                    // Retry after a short delay
                    setTimeout(() => {
                        if (!hasNotifiedBackendRef.current && socket) {
                            socket.emit('game_created_on_chain', {
                                game_id: backendGameId,
                                tx_hash: txHash,
                            });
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
    }, [isGameCreatedOnChain, step, socket, backendGameId, txHash]);

    const isProcessing =
        isApproving ||
        isApprovingConfirming ||
        isCreatingGame ||
        isWaitingForGameCreation ||
        step === 'requesting_backend' ||
        step === 'notifying';

    // Function to reset state and allow user to try again
    const resetGameCreation = useCallback(() => {
        console.log('🔄 Resetting game creation state');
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
        createCompetitiveGame,
        resetGameCreation,

        // State
        step,
        isProcessing,
        needsApproval,
        contractGameId: contractGameId ? contractGameId.toString() : null,
        backendGameId,

        // Individual step states
        isRequestingBackend: step === 'requesting_backend',
        isApproving: isApproving || isApprovingConfirming,
        isCreating: isCreatingGame || isWaitingForGameCreation,
        isNotifying: step === 'notifying',
        isComplete: step === 'complete',

        // Errors
        error: error || (approvalError ? approvalError.message : null),

        // Transaction hashes
        createGameHash: txHash,
    };
}
