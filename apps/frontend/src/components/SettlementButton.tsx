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
import { BrutalistButton } from '@/components/ui/neo/BrutalistButton';
import { useGameSettlement } from '@/lib/useGameSettlement';
import { useExistingSocket } from '@/lib/useSocket';
import { Loader2, CheckCircle2, AlertCircle, ExternalLink, Zap } from 'lucide-react';

interface SettlementButtonProps {
    /** Internal backend UUID — used for the sign-result API call */
    backendGameId: string;
    /** On-chain numeric game ID — used for the smart-contract call */
    contractGameId: string;
    winner: 'host' | 'opponent' | 'draw';
    isWinner: boolean;
    onSuccess?: () => void;
}

export function SettlementButton({ backendGameId, contractGameId, winner, isWinner, onSuccess }: SettlementButtonProps) {
    const [hasSettled, setHasSettled] = useState(false);
    const [autoSettlementStatus, setAutoSettlementStatus] = useState<{
        pending: boolean;
        success: boolean;
        error: string | null;
        txHash?: string;
    }>({
        pending: true,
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

    useEffect(() => {
        if (!socket || !isConnected) return;

        const handleAutoSettlement = (data: {
            success: boolean;
            txHash?: string;
            error?: string;
        }) => {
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

        const timeout = setTimeout(() => {
            if (autoSettlementStatus.pending) {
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
        await settleGame({ backendGameId, contractGameId, winner });
    };

    // Auto settlement pending
    if (autoSettlementStatus.pending) {
        return (
            <div className="space-y-2 font-mono text-center">
                <div className="flex items-center justify-center gap-2 text-neo-black">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-xs font-bold uppercase tracking-wider">Processing payout...</span>
                </div>
                <p className="text-xs text-neo-black/60 normal-case">
                    {isWinner
                        ? <span className="font-sans">Your winnings are being sent. This may take a few moments.</span>
                        : <span className="font-sans">Settling the game on-chain automatically.</span>}
                </p>
                <div className="flex items-center justify-center gap-1 text-xs text-neo-black/40">
                    <Zap className="h-3 w-3" />
                    <span className="normal-case">Gasless settlement — no fee on your end</span>
                </div>
            </div>
        );
    }

    // Auto settlement success
    if (autoSettlementStatus.success) {
        return (
            <div className="space-y-2 font-mono text-center">
                <div className="flex items-center justify-center gap-2 text-neo-black">
                    <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                    <span className="text-xs font-bold uppercase tracking-wider">
                        {isWinner ? 'Payout Complete' : 'Game Settled'}
                    </span>
                </div>
                {autoSettlementStatus.txHash && (
                    <a
                        href={`https://sepolia.basescan.org/tx/${autoSettlementStatus.txHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-neo-black underline underline-offset-2 hover:text-neo-black/70 transition-colors normal-case"
                    >
                        View on-chain
                        <ExternalLink className="h-3 w-3" />
                    </a>
                )}
            </div>
        );
    }

    // Manual settlement success
    if (manualSuccess || hasSettled) {
        return (
            <div className="space-y-2 font-mono text-center">
                <div className="flex items-center justify-center gap-2 text-neo-black">
                    <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                    <span className="text-xs font-bold uppercase tracking-wider">Game Settled</span>
                </div>
                {manualTxHash && (
                    <a
                        href={`https://sepolia.basescan.org/tx/${manualTxHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-neo-black underline underline-offset-2 hover:text-neo-black/70 transition-colors normal-case"
                    >
                        View on-chain
                        <ExternalLink className="h-3 w-3" />
                    </a>
                )}
            </div>
        );
    }

    // Manual settlement fallback (auto failed)
    if (autoSettlementStatus.error || manualError) {
        const isLoading = isGettingSignature || isSettling || isConfirming;
        const loadingText = isGettingSignature
            ? 'Getting signature...'
            : isSettling
                ? 'Confirming...'
                : isConfirming
                    ? 'Waiting for block...'
                    : isWinner
                        ? 'Claim Prize Manually'
                        : 'Settle Match Manually';

        return (
            <div className="space-y-3 font-mono">
                <div className="border-2 border-neo-black bg-[var(--warning)] p-3">
                    <div className="flex items-center gap-2 text-neo-black mb-1">
                        <AlertCircle className="h-4 w-4 flex-shrink-0" />
                        <span className="text-xs font-bold uppercase tracking-wider">Auto payout failed</span>
                    </div>
                    <p className="font-sans text-xs text-neo-black/70">
                        {autoSettlementStatus.error || 'Please settle manually to claim your ' + (isWinner ? 'winnings' : 'refund') + '.'}
                    </p>
                </div>

                {manualError && (
                    <div className="border-2 border-neo-black bg-[var(--error)] p-3">
                        <div className="flex items-center gap-2 text-white">
                            <AlertCircle className="h-4 w-4 flex-shrink-0" />
                            <span className="text-xs font-bold normal-case">{manualError}</span>
                        </div>
                    </div>
                )}

                <BrutalistButton
                    onClick={handleManualSettle}
                    disabled={isLoading}
                    className="w-full h-12 text-sm"
                >
                    {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    {loadingText}
                </BrutalistButton>

                <p className="font-sans text-xs text-neo-black/50 text-center">
                    Note: manual settlement requires a gas fee.
                </p>
            </div>
        );
    }

    return (
        <p className="text-xs text-neo-black/50 text-center font-mono">Waiting for settlement...</p>
    );
}
