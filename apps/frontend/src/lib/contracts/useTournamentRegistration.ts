/**
 * High-level hook for tournament registration with USDC approval flow
 * Handles USDC approval and tournament registration in one flow
 * 
 * FIXES APPLIED:
 * - C-1: Uses useTournamentUSDCApproval to approve to vault (not escrow)
 * - C-3: Passes raw passcode string for contract to hash
 * - Uses pendingRegistration flag for proper state sync
 * - C-5: Wait for transaction confirmation before declaring success
 */

import { useCallback, useState, useEffect } from 'react';
import { useAccount, useWaitForTransactionReceipt } from 'wagmi';
import { useTournamentUSDCApproval } from '../useTournamentUSDCApproval';
import { useSwissTournament } from './useSwissTournament';
import { parseTransactionError, formatErrorMessage } from '../parseTransactionError';
import { stringToBytes } from 'viem';

interface TournamentRegistrationParams {
    tournamentAddress: `0x${string}`;
    entryFeeUSDC: number;
    passcode?: string; // Optional raw passcode for private tournaments (contract will hash it)
}

export function useTournamentRegistration() {
    const { address } = useAccount();
    const [error, setError] = useState<string | null>(null);
    const [step, setStep] = useState<'idle' | 'approving' | 'registering' | 'confirming' | 'complete'>('idle');
    const [tournamentAddress, setTournamentAddress] = useState<`0x${string}` | undefined>();
    const [entryFee, setEntryFee] = useState<number>(0);
    const [passcode, setPasscode] = useState<string | undefined>();

    // Flag to indicate we should proceed to registration when state is ready
    const [pendingRegistration, setPendingRegistration] = useState(false);

    // Flag to track when we're waiting for vault address to be available for approval
    const [pendingApprovalCheck, setPendingApprovalCheck] = useState(false);

    // C-5 FIX: Track registration transaction hash for confirmation
    const [registrationTxHash, setRegistrationTxHash] = useState<`0x${string}` | undefined>();

    // C-1 FIX: Use tournament-specific USDC approval (approves to vault, not escrow)
    const {
        vaultAddress,
        approveAsync,
        isApproving,
        isConfirming: isApprovingConfirming,
        isApprovalConfirmed,
        approvalError,
        refetchAllowance,
    } = useTournamentUSDCApproval({
        tournamentAddress,
        amountUSDC: entryFee
    });

    // Tournament hook - uses state value (will re-render when tournamentAddress changes)
    const {
        registerPlayer,
        registerPlayerWithPasscode,
        isConfigLoaded,
        refetchConfig,
        error: registrationError
    } = useSwissTournament(tournamentAddress);

    // C-5 FIX: Wait for transaction receipt confirmation
    const {
        data: txReceipt,
        isLoading: isConfirmingTx,
        isError: isTxError,
        error: txReceiptError
    } = useWaitForTransactionReceipt({
        hash: registrationTxHash,
        confirmations: 1,
    });

    // Handle approval errors
    useEffect(() => {
        if (approvalError) {
            const parsedError = parseTransactionError(approvalError);
            const errorMessage = formatErrorMessage(parsedError);
            setError(errorMessage);
            setStep('idle');
            setPendingRegistration(false);
            setPendingApprovalCheck(false);
        }
    }, [approvalError]);

    // Handle registration errors from the hook
    useEffect(() => {
        if (registrationError) {
            setError(registrationError);
            setStep('idle');
            setPendingRegistration(false);
            setPendingApprovalCheck(false);
        }
    }, [registrationError]);

    // C-5 FIX: Handle transaction receipt confirmation
    useEffect(() => {
        if (!registrationTxHash) return;

        if (txReceipt) {
            if (txReceipt.status === 'success') {
                console.log('✅ Registration transaction confirmed successfully:', registrationTxHash);
                setStep('complete');
                setRegistrationTxHash(undefined);
            } else {
                // Transaction was mined but reverted
                console.error('❌ Registration transaction reverted:', registrationTxHash);
                setError('Transaction reverted. You may already be registered for this tournament.');
                setStep('idle');
                setRegistrationTxHash(undefined);
            }
        }

        if (isTxError && txReceiptError) {
            console.error('❌ Error waiting for transaction receipt:', txReceiptError);
            const parsedError = parseTransactionError(txReceiptError);
            const errorMessage = formatErrorMessage(parsedError);
            setError(errorMessage);
            setStep('idle');
            setRegistrationTxHash(undefined);
        }
    }, [txReceipt, isTxError, txReceiptError, registrationTxHash]);

    // Auto-proceed to registration after approval
    useEffect(() => {
        if (isApprovalConfirmed && step === 'approving') {
            console.log('✅ Approval confirmed, setting pending registration');
            setPendingRegistration(true);
        }
    }, [isApprovalConfirmed, step]);

    // RACE CONDITION FIX: Wait for vault address before proceeding with approval
    // This effect runs when vaultAddress becomes available after setting tournamentAddress
    useEffect(() => {
        if (!pendingApprovalCheck) return;
        if (!vaultAddress) {
            console.log('⏳ Waiting for vault address to be fetched...');
            return; // Still waiting for vault address
        }
        if (!tournamentAddress || entryFee <= 0) return;

        const checkAndApprove = async () => {
            try {
                console.log('🏦 Vault address available:', vaultAddress);

                // Refetch allowance to check if approval is needed
                const allowanceResult = await refetchAllowance();
                const currentAllowance = allowanceResult.data || 0n;
                const requiredAmount = BigInt(Math.round(entryFee * 1_000_000)); // USDC has 6 decimals
                const actuallyNeedsApproval = currentAllowance < requiredAmount;

                console.log('🔍 Approval check:', {
                    currentAllowance: currentAllowance.toString(),
                    requiredAmount: requiredAmount.toString(),
                    needsApproval: actuallyNeedsApproval,
                });

                if (actuallyNeedsApproval) {
                    console.log('📝 Approval needed, requesting approval to vault:', vaultAddress);
                    setStep('approving');

                    await approveAsync();
                    console.log('✅ Approval transaction submitted, waiting for confirmation...');
                    // Auto-proceed will happen in useEffect when isApprovalConfirmed becomes true
                } else {
                    console.log('✅ Already approved (allowance sufficient), setting pending registration');
                    setPendingRegistration(true);
                }
            } catch (err: unknown) {
                console.error('❌ Approval flow error:', err);
                const parsedError = parseTransactionError(err);
                const errorMessage = formatErrorMessage(parsedError);
                setError(errorMessage);
                setStep('idle');
            } finally {
                setPendingApprovalCheck(false);
            }
        };

        checkAndApprove();
    }, [pendingApprovalCheck, vaultAddress, tournamentAddress, entryFee, refetchAllowance, approveAsync]);

    // RACE CONDITION FIX: Execute registration when state is ready
    // This effect runs AFTER tournamentAddress state has been updated
    // Uses retry mechanism to wait for config to load
    useEffect(() => {
        if (!pendingRegistration) return;
        if (!tournamentAddress) return; // Wait for state to be set
        if (!address) {
            setError('Wallet not connected');
            setPendingRegistration(false);
            return;
        }

        let retryCount = 0;
        const maxRetries = 10;
        const baseDelay = 300; // ms

        const executeRegistration = async (): Promise<void> => {
            // Check if config is loaded, retry if not
            if (!isConfigLoaded) {
                retryCount++;
                if (retryCount <= maxRetries) {
                    const delay = Math.min(baseDelay * Math.pow(1.5, retryCount - 1), 3000);
                    console.log(`⏳ Waiting for tournament config to load (attempt ${retryCount}/${maxRetries})...`);
                    // Force refetch config on retry
                    refetchConfig();
                    setTimeout(() => executeRegistration(), delay);
                    return;
                } else {
                    console.error('❌ Tournament config failed to load after max retries');
                    setError('Tournament config failed to load. Please refresh and try again.');
                    setStep('idle');
                    setPendingRegistration(false);
                    return;
                }
            }

            try {
                setStep('registering');
                console.log('📝 Registering player for tournament:', tournamentAddress);

                let hash: `0x${string}` | null;

                if (passcode) {
                    // C-3 FIX: Pass raw passcode as bytes32 (padded)
                    // Contract will hash it with keccak256(abi.encodePacked(passcode))
                    // We need to convert string to bytes32 (right-padded with zeros)
                    const passcodeBytes = stringToBytes(passcode);
                    // Pad to 32 bytes and convert to hex
                    const padded = new Uint8Array(32);
                    padded.set(passcodeBytes.slice(0, 32));
                    const paddedPasscode = ('0x' + Array.from(padded).map(b => b.toString(16).padStart(2, '0')).join('')) as `0x${string}`;
                    console.log('🔐 Registering with passcode (bytes32):', paddedPasscode);
                    hash = await registerPlayerWithPasscode(paddedPasscode);
                } else {
                    hash = await registerPlayer();
                }

                if (hash) {
                    console.log('📤 Registration transaction sent:', hash);
                    // C-5 FIX: Set hash and wait for confirmation instead of immediately marking complete
                    setStep('confirming');
                    setRegistrationTxHash(hash);
                } else {
                    // registerPlayer returns null if config not loaded - this shouldn't happen with retry
                    setError('Registration failed - no transaction hash returned. Please try again.');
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
    }, [pendingRegistration, tournamentAddress, address, passcode, registerPlayer, registerPlayerWithPasscode, isConfigLoaded]);

    const registerForTournament = useCallback(
        async (params: TournamentRegistrationParams) => {
            if (!address) {
                setError('Wallet not connected');
                return;
            }

            try {
                setError(null);
                setPendingApprovalCheck(false);
                setPendingRegistration(false);
                setRegistrationTxHash(undefined);

                // Update state - this will trigger re-render and hook update
                setTournamentAddress(params.tournamentAddress);
                setEntryFee(params.entryFeeUSDC);
                setPasscode(params.passcode);

                console.log('🎯 Starting tournament registration flow for:', params.tournamentAddress);
                console.log('💰 Entry fee:', params.entryFeeUSDC, 'USDC');

                // For free tournaments, skip approval and set pending registration
                // The useEffect will execute registration after state update
                if (params.entryFeeUSDC === 0) {
                    console.log('✅ Free tournament (entry fee = 0), skipping USDC approval');
                    setPendingRegistration(true);
                    return;
                }

                // Validate paid tournament
                if (params.entryFeeUSDC < 0) {
                    setError('Invalid entry fee: must be non-negative');
                    return;
                }

                // RACE CONDITION FIX: Instead of waiting a fixed time for vault address,
                // set a flag that the useEffect will pick up once vault address is available
                console.log('⏳ Initiating approval check, waiting for vault address...');
                setStep('approving');
                setPendingApprovalCheck(true);
                // The useEffect will handle the rest once vaultAddress is available
            } catch (err: unknown) {
                console.error('❌ Registration flow error:', err);
                const parsedError = parseTransactionError(err);
                const errorMessage = formatErrorMessage(parsedError);
                setError(errorMessage);
                setStep('idle');
            }
        },
        [address]
    );

    const reset = useCallback(() => {
        setError(null);
        setStep('idle');
        setTournamentAddress(undefined);
        setEntryFee(0);
        setPasscode(undefined);
        setPendingRegistration(false);
        setPendingApprovalCheck(false);
        setRegistrationTxHash(undefined);
    }, []);

    return {
        registerForTournament,
        reset,
        isRegistering: step !== 'idle' && step !== 'complete',
        isApproving: step === 'approving' || isApproving || isApprovingConfirming,
        isSubmittingRegistration: step === 'registering',
        isConfirmingRegistration: step === 'confirming' || isConfirmingTx,
        isComplete: step === 'complete',
        error,
        step,
        vaultAddress, // Expose for debugging
    };
}
