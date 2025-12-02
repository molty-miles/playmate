/**
 * Settlement Button Component
 * Shows settlement UI for completed competitive games
 * 
 * Features:
 * - Listens for automatic settlement from backend
 * - Shows "Processing automatic payout..." while waiting
 * - Only shows manual "Settle Match" button if auto-settlement fails
 * - Displays success state with transaction link
 */

'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useGameSettlement } from '@/lib/useGameSettlement';
import { useExistingSocket } from '@/lib/useSocket';
import { Loader2, CheckCircle2, AlertCircle, ExternalLink, Zap } from 'lucide-react';

interface SettlementButtonProps {
    gameId: string;
    winner: 'host' | 'opponent' | 'draw';
    isWinner: boolean;
    onSuccess?: () => void;
}

export function SettlementButton({ gameId, winner, isWinner, onSuccess }: SettlementButtonProps) {
    const [hasSettled, setHasSettled] = useState(false);
    const [autoSettlementStatus, setAutoSettlementStatus] = useState<{
        pending: boolean;
        success: boolean;
        error: string | null;
        txHash?: string;
    }>({
        pending: true, // Assume auto settlement is being attempted initially
        success: false,
        error: null,
    });

    const { socket, isConnected } = useExistingSocket();
    const {
        settleGame,
        isGettingSignature,
        isSettling,
        isConfirming,
        isSuccess: manualSuccess,
        error: manualError,
        txHash: manualTxHash,
    } = useGameSettlement();

    // Listen for automatic settlement result from backend
    useEffect(() => {
        if (!socket || !isConnected) return;

        const handleAutoSettlement = (data: {
            success: boolean;
            txHash?: string;
            error?: string;
        }) => {
            console.log('[SettlementButton] Received auto settlement result:', data);
            
            setAutoSettlementStatus({
                pending: false,
                success: data.success,
                error: data.error || null,
                txHash: data.txHash,
            });

            if (data.success && onSuccess) {
                setHasSettled(true);
                onSuccess();
            }
        };

        socket.on('game_settled_automatically', handleAutoSettlement);

        // Timeout after 30 seconds if no response from backend
        const timeout = setTimeout(() => {
            if (autoSettlementStatus.pending) {
                console.warn('[SettlementButton] Auto settlement timeout - showing manual option');
                setAutoSettlementStatus({
                    pending: false,
                    success: false,
                    error: 'Automatic settlement timed out. Please settle manually.',
                });
            }
        }, 30000);

        return () => {
            socket.off('game_settled_automatically', handleAutoSettlement);
            clearTimeout(timeout);
        };
    }, [socket, isConnected, onSuccess, autoSettlementStatus.pending]);

    const handleManualSettle = async () => {
        await settleGame({ gameId, winner });
        if (manualSuccess && onSuccess) {
            setHasSettled(true);
            onSuccess();
        }
    };

    // Show automatic settlement pending state
    if (autoSettlementStatus.pending) {
        return (
            <div className="space-y-3">
                <div className="flex items-center justify-center gap-2 text-blue-600 dark:text-blue-400">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span className="font-semibold">Processing automatic payout...</span>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                    {isWinner 
                        ? 'Your winnings are being sent automatically. This may take a few moments.'
                        : 'The game is being settled on-chain automatically.'}
                </p>
                <div className="flex items-center justify-center gap-1 text-xs text-gray-400">
                    <Zap className="h-3 w-3" />
                    <span>Gasless settlement powered by relayer</span>
                </div>
            </div>
        );
    }

    // Show automatic settlement success
    if (autoSettlementStatus.success) {
        return (
            <div className="space-y-3">
                <div className="flex items-center justify-center gap-2 text-green-600 dark:text-green-400">
                    <CheckCircle2 className="h-5 w-5" />
                    <span className="font-semibold">
                        {isWinner ? 'Payout Completed!' : 'Game Settled Successfully!'}
                    </span>
                </div>
                {autoSettlementStatus.txHash && (
                    <a
                        href={`https://sepolia.basescan.org/tx/${autoSettlementStatus.txHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-2 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
                    >
                        View Transaction
                        <ExternalLink className="h-4 w-4" />
                    </a>
                )}
                <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
                    ✨ Settled automatically - no gas fees paid by you!
                </p>
            </div>
        );
    }

    // Show manual settlement success (if user settled manually)
    if (manualSuccess || hasSettled) {
        return (
            <div className="space-y-3">
                <div className="flex items-center justify-center gap-2 text-green-600 dark:text-green-400">
                    <CheckCircle2 className="h-5 w-5" />
                    <span className="font-semibold">Game Settled Successfully!</span>
                </div>
                {manualTxHash && (
                    <a
                        href={`https://sepolia.basescan.org/tx/${manualTxHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-2 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
                    >
                        View Transaction
                        <ExternalLink className="h-4 w-4" />
                    </a>
                )}
            </div>
        );
    }

    // Show manual settlement option only if auto settlement failed
    if (autoSettlementStatus.error || manualError) {
        const isLoading = isGettingSignature || isSettling || isConfirming;
        const loadingText = isGettingSignature
            ? 'Getting signature...'
            : isSettling
                ? 'Confirming transaction...'
                : isConfirming
                    ? 'Waiting for confirmation...'
                    : isWinner
                        ? 'Claim Prize Manually'
                        : 'Settle Match Manually';

        return (
            <div className="space-y-3">
                <div className="flex flex-col items-center gap-2 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
                    <div className="flex items-center gap-2 text-yellow-700 dark:text-yellow-400 text-sm font-medium">
                        <AlertCircle className="h-4 w-4" />
                        <span>Automatic payout failed</span>
                    </div>
                    {autoSettlementStatus.error && (
                        <p className="text-xs text-yellow-600 dark:text-yellow-500 text-center">
                            {autoSettlementStatus.error}
                        </p>
                    )}
                    <p className="text-xs text-gray-600 dark:text-gray-400 text-center">
                        Please settle the game manually to claim your {isWinner ? 'winnings' : 'refund'}.
                    </p>
                </div>

                {manualError && (
                    <div className="flex items-center gap-2 text-red-600 dark:text-red-400 text-sm p-2 bg-red-50 dark:bg-red-900/20 rounded">
                        <AlertCircle className="h-4 w-4" />
                        <span>{manualError}</span>
                    </div>
                )}

                <Button
                    onClick={handleManualSettle}
                    disabled={isLoading}
                    className="w-full rounded-3xl py-4 text-base font-semibold"
                >
                    {isLoading && <Loader2 className="h-5 w-5 mr-2 animate-spin" />}
                    {loadingText}
                </Button>

                <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
                    Note: You will pay gas fees for manual settlement
                </p>
            </div>
        );
    }

    // This state should never be reached with auto settlement enabled
    // But provide a fallback just in case
    return (
        <div className="space-y-3">
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                Waiting for settlement...
            </p>
        </div>
    );
}
