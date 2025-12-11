/**
 * High-level hook for tournament registration with USDC approval flow
 * Handles USDC approval and tournament registration in one flow
 * 
 * M-01 FIX: Updated to use new registerPlayer() and registerPlayerWithPasscode() methods
 * RACE CONDITION FIX: Uses pendingRegistration flag with useEffect for proper state sync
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

    // Flag to indicate we should proceed to registration when state is ready
    const [pendingRegistration, setPendingRegistration] = useState(false);

    // USDC approval hook
    const {
        approveAsync,
        isApproving,
        isConfirming: isApprovingConfirming,
        isApprovalConfirmed,
        approvalError,
        refetchAllowance,
    } = useUSDCApproval(entryFee);

    // Tournament hook - uses state value (will re-render when tournamentAddress changes)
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
            setPendingRegistration(false);
        }
    }, [approvalError]);

    // Handle registration errors
    useEffect(() => {
        if (registrationError) {
            setError(registrationError);
            setStep('idle');
            setPendingRegistration(false);
        }
    }, [registrationError]);

    // Auto-proceed to registration after approval
    useEffect(() => {
        if (isApprovalConfirmed && step === 'approving') {
            console.log('✅ Approval confirmed, setting pending registration');
            setPendingRegistration(true);
        }
    }, [isApprovalConfirmed, step]);

    // RACE CONDITION FIX: Execute registration when state is ready
    // This effect runs AFTER tournamentAddress state has been updated
    useEffect(() => {
        if (!pendingRegistration) return;
        if (!tournamentAddress) return; // Wait for state to be set
        if (!address) {
            setError('Wallet not connected');
            setPendingRegistration(false);
            return;
        }

        const executeRegistration = async () => {
            try {
                setStep('registering');
                console.log('📝 Registering player for tournament:', tournamentAddress);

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
                    setError('Registration failed - no transaction hash returned');
                    setStep('idle');
                }
            } catch (err: unknown) {
                console.error('❌ Registration error:', err);
                const parsedError = parseTransactionError(err);
                const errorMessage = formatErrorMessage(parsedError);
                setError(errorMessage);
                setStep('idle');
            } finally {
                setPendingRegistration(false);
            }
        };

        executeRegistration();
    }, [pendingRegistration, tournamentAddress, address, passcode, registerPlayer, registerPlayerWithPasscode]);

    const registerForTournament = useCallback(
        async (params: TournamentRegistrationParams) => {
            if (!address) {
                setError('Wallet not connected');
                return;
            }

            try {
                setError(null);

                // Update state - this will trigger re-render and hook update
                setTournamentAddress(params.tournamentAddress);
                setEntryFee(params.entryFeeUSDC);
                setPasscode(params.passcode);

                console.log('🎯 Starting tournament registration flow for:', params.tournamentAddress);

                // For free tournaments, skip approval and set pending registration
                // The useEffect will execute registration after state update
                if (params.entryFeeUSDC === 0) {
                    console.log('✅ Free tournament, setting pending registration');
                    setPendingRegistration(true);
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
                    console.log('✅ Approval transaction submitted, waiting for confirmation...');
                    // Auto-proceed will happen in useEffect when isApprovalConfirmed becomes true
                } else {
                    console.log('✅ Already approved, setting pending registration');
                    setPendingRegistration(true);
                }
            } catch (err: unknown) {
                console.error('❌ Registration flow error:', err);
                const parsedError = parseTransactionError(err);
                const errorMessage = formatErrorMessage(parsedError);
                setError(errorMessage);
                setStep('idle');
            }
        },
        [address, approveAsync, refetchAllowance]
    );

    const reset = useCallback(() => {
        setError(null);
        setStep('idle');
        setTournamentAddress(undefined);
        setEntryFee(0);
        setPasscode(undefined);
        setPendingRegistration(false);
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
