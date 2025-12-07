/**
 * High-level hook for tournament registration with USDC approval flow
 * Handles USDC approval and tournament registration in one flow
 * 
 * M-01 FIX: Updated to use new registerPlayer() and registerPlayerWithPasscode() methods
 */

import { useCallback, useState, useEffect } from 'react';
import { useAccount } from 'wagmi';
import { useUSDCApproval } from '../useUSDCApproval';
import { useSwissTournament } from './useSwissTournament';
import { parseTransactionError, formatErrorMessage } from '../parseTransactionError';

interface TournamentRegistrationParams {
    tournamentAddress: `0x${string}`;
    entryFeeUSDC: number;
    passcode?: string; // Optional passcode for private tournaments
}

export function useTournamentRegistration() {
    const { address } = useAccount();
    const [error, setError] = useState<string | null>(null);
    const [step, setStep] = useState<'idle' | 'approving' | 'registering' | 'complete'>('idle');
    const [tournamentAddress, setTournamentAddress] = useState<`0x${string}` | undefined>();
    const [entryFee, setEntryFee] = useState<number>(0);
    const [passcode, setPasscode] = useState<string | undefined>();

    // USDC approval hook
    const {
        needsApproval,
        approveAsync,
        isApproving,
        isConfirming: isApprovingConfirming,
        isApprovalConfirmed,
        approvalError,
        refetchAllowance,
    } = useUSDCApproval(entryFee);

    // Tournament hook - now with updated API
    const {
        registerPlayer,
        registerPlayerWithPasscode,
        error: registrationError
    } = useSwissTournament(tournamentAddress);

    // Handle approval errors
    useEffect(() => {
        if (approvalError) {
            const parsedError = parseTransactionError(approvalError);
            const errorMessage = formatErrorMessage(parsedError);
            setError(errorMessage);
            setStep('idle');
        }
    }, [approvalError]);

    // Handle registration errors
    useEffect(() => {
        if (registrationError) {
            setError(registrationError);
            setStep('idle');
        }
    }, [registrationError]);

    // Auto-proceed to registration after approval
    useEffect(() => {
        if (isApprovalConfirmed && step === 'approving') {
            console.log('✅ Approval confirmed, proceeding to registration');
            proceedToRegistration();
        }
    }, [isApprovalConfirmed, step]);

    const proceedToRegistration = useCallback(async () => {
        if (!address) {
            setError('Wallet not connected');
            return;
        }

        try {
            setStep('registering');
            console.log('📝 Registering player for tournament');

            // M-01 FIX: Use the correct registration method based on whether passcode is provided
            let hash: `0x${string}` | null;

            if (passcode) {
                hash = await registerPlayerWithPasscode(passcode);
            } else {
                hash = await registerPlayer();
            }

            if (hash) {
                console.log('✅ Registration transaction sent:', hash);
                setStep('complete');
            } else {
                setError('Registration failed');
                setStep('idle');
            }
        } catch (err: unknown) {
            console.error('❌ Registration error:', err);
            const parsedError = parseTransactionError(err);
            const errorMessage = formatErrorMessage(parsedError);
            setError(errorMessage);
            setStep('idle');
        }
    }, [address, registerPlayer, registerPlayerWithPasscode, passcode]);

    const registerForTournament = useCallback(
        async (params: TournamentRegistrationParams) => {
            if (!address) {
                setError('Wallet not connected');
                return;
            }

            try {
                setError(null);
                setTournamentAddress(params.tournamentAddress);
                setEntryFee(params.entryFeeUSDC);
                setPasscode(params.passcode);

                console.log('🎯 Starting tournament registration flow');

                // For free tournaments, skip approval
                if (params.entryFeeUSDC === 0) {
                    console.log('✅ Free tournament, proceeding to registration');
                    await proceedToRegistration();
                    return;
                }

                // Refetch allowance to check if approval is needed
                const allowanceResult = await refetchAllowance();
                const currentAllowance = allowanceResult.data || 0n;
                const requiredAmount = BigInt(params.entryFeeUSDC * 1_000_000); // USDC has 6 decimals
                const actuallyNeedsApproval = currentAllowance < requiredAmount;

                console.log('🔍 Approval check:', {
                    currentAllowance: currentAllowance.toString(),
                    requiredAmount: requiredAmount.toString(),
                    needsApproval: actuallyNeedsApproval,
                });

                if (actuallyNeedsApproval) {
                    console.log('📝 Approval needed, requesting approval');
                    setStep('approving');

                    await approveAsync();
                    console.log('✅ Approval transaction submitted');
                    // Auto-proceed will happen in useEffect
                } else {
                    console.log('✅ Already approved, proceeding to registration');
                    await proceedToRegistration();
                }
            } catch (err: unknown) {
                console.error('❌ Registration flow error:', err);
                const parsedError = parseTransactionError(err);
                const errorMessage = formatErrorMessage(parsedError);
                setError(errorMessage);
                setStep('idle');
            }
        },
        [address, approveAsync, refetchAllowance, proceedToRegistration]
    );

    const reset = useCallback(() => {
        setError(null);
        setStep('idle');
        setTournamentAddress(undefined);
        setEntryFee(0);
        setPasscode(undefined);
    }, []);

    return {
        registerForTournament,
        reset,
        isRegistering: step !== 'idle' && step !== 'complete',
        isApproving: step === 'approving' || isApproving || isApprovingConfirming,
        isSubmittingRegistration: step === 'registering',
        isComplete: step === 'complete',
        error,
        step,
    };
}
