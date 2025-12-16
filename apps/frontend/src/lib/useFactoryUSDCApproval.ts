/**
 * Factory USDC Approval Hook
 * Handles USDC token approval for tournament creation (approves to TournamentFactory)
 * 
 * IMPORTANT: This is for CREATING tournaments with a prize pool.
 * The TournamentFactory needs approval to transfer USDC for the initial prize pool.
 */

import { useCallback, useEffect } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { erc20Abi, parseUnits } from 'viem';

const USDC_ADDRESS = process.env.NEXT_PUBLIC_USDC_ADDRESS as `0x${string}`;
const FACTORY_ADDRESS = process.env.NEXT_PUBLIC_TOURNAMENT_FACTORY_ADDRESS as `0x${string}`;

interface UseFactoryUSDCApprovalOptions {
    amountUSDC?: number;
}

export function useFactoryUSDCApproval({ amountUSDC }: UseFactoryUSDCApprovalOptions) {
    const { address } = useAccount();

    // Convert USDC amount to base units (6 decimals)
    const amount = amountUSDC ? parseUnits(amountUSDC.toString(), 6) : 0n;

    // Check current allowance to the factory
    const { data: allowance, refetch: refetchAllowance, isLoading: isCheckingAllowance } = useReadContract({
        address: USDC_ADDRESS,
        abi: erc20Abi,
        functionName: 'allowance',
        args: address && FACTORY_ADDRESS ? [address, FACTORY_ADDRESS] : undefined,
        query: {
            enabled: !!address && !!FACTORY_ADDRESS && amount > 0n,
        },
    });

    // Approve transaction
    const {
        data: approvalHash,
        writeContractAsync,
        isPending: isApproving,
        error: approvalError,
    } = useWriteContract();

    // Wait for approval confirmation
    const { isLoading: isConfirming, isSuccess: isApprovalConfirmed } =
        useWaitForTransactionReceipt({
            hash: approvalHash,
        });

    // Refetch allowance after a successful approval
    useEffect(() => {
        if (isApprovalConfirmed) {
            console.log('✅ Factory approval confirmed! Refetching allowance...');
            refetchAllowance();
        }
    }, [isApprovalConfirmed, refetchAllowance]);

    // Async approve function
    const approveAsync = useCallback(async () => {
        console.log('🔵 Factory approveAsync() called', {
            address,
            factory: FACTORY_ADDRESS,
            amount: amount.toString(),
        });

        if (!address || !FACTORY_ADDRESS || amount === 0n) {
            const error = new Error('Cannot approve: missing address, factory, or amount');
            console.error('❌', error.message);
            throw error;
        }

        // Use large approval amount for better UX
        const approvalAmount = parseUnits('1000000', 6); // 1 million USDC

        console.log('📤 Calling writeContractAsync for factory approval to:', FACTORY_ADDRESS);

        try {
            const hash = await writeContractAsync({
                address: USDC_ADDRESS,
                abi: erc20Abi,
                functionName: 'approve',
                args: [FACTORY_ADDRESS, approvalAmount],
            });

            console.log('✅ Factory approval transaction sent:', hash);
            return hash;
        } catch (error: unknown) {
            console.error('❌ Factory approval transaction failed:', error);
            throw error;
        }
    }, [address, amount, writeContractAsync]);

    const needsApproval = FACTORY_ADDRESS ? (allowance || 0n) < amount : false;

    return {
        // State
        allowance: allowance || 0n,
        needsApproval,

        // Actions
        approveAsync,
        refetchAllowance,

        // Loading states
        isApproving,
        isConfirming,
        isApprovalConfirmed,
        isCheckingAllowance,

        // Errors
        approvalError,

        // Transaction hash
        approvalHash,
    };
}
