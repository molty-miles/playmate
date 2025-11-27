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

import { useCallback, useState, useEffect } from 'react';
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

    const { isLoading: isWaitingForGameCreation, isSuccess: isGameCreatedOnChain } =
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
            console.error('Error creating game on-chain:', err);
            // If user rejected, we should go back to a state where they can try again
            // But we need to keep the contract_game_id as it was already generated
            // Reset step to 'idle' will trigger approval check -> proceedToCreateGame loop if we are not careful
            // But since approval is already done, it would loop.
            // So we should stay in 'creating' state but maybe show error and allow retry?
            // Or reset to a state where user clicks "Create" again.
            // But 'idle' logic is auto-advancing.
            
            // Fix: If error, set error and stop. User can click "Find Match" again which calls createCompetitiveGame
            // createCompetitiveGame resets everything.
            setError(err.message || 'Failed to create game on-chain');
            setStep('idle'); // This might trigger the loop if not careful.
            
            // Actually, if we setStep('idle'), the useEffect will see needsApproval=false and call proceedToCreateGame again immediately!
            // We need to avoid that.
            // Maybe we should just set error and maybe clear gameParams so the effect doesn't run?
            setGameParams(null); // Stop the auto-retry loop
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
                console.error('Error creating competitive game:', err);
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
                console.error('Failed to refetch allowance', refetchError);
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

    // Effect: After game created on-chain, notify backend
    useEffect(() => {
        if (!isGameCreatedOnChain || step !== 'creating') return;
        if (!socket || !backendGameId || !txHash) return;

        console.log('✅ Game created on-chain, notifying backend...');
        setStep('notifying');

        // Notify backend that game was created on-chain
        socket.emit('game_created_on_chain', {
            game_id: backendGameId,
            tx_hash: txHash,
        });

        console.log('📤 Emitted game_created_on_chain to backend:', {
            game_id: backendGameId,
            tx_hash: txHash,
        });

        // Mark as complete
        setStep('complete');
    }, [isGameCreatedOnChain, step, socket, backendGameId, txHash]);

    const isProcessing =
        isApproving ||
        isApprovingConfirming ||
        isCreatingGame ||
        isWaitingForGameCreation ||
        step === 'requesting_backend' ||
        step === 'notifying';

    return {
        createCompetitiveGame,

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
