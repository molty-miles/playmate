/**
 * Tournament USDC Approval Hook
 * Handles USDC token approval for tournament registration (approves to TournamentVault)
 * 
 * IMPORTANT: This is different from useUSDCApproval which approves to CheckersEscrowV4.
 * Tournament registration requires approval to the tournament's vault contract.
 */

import { useCallback, useEffect, useState } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt, usePublicClient } from 'wagmi';
import { erc20Abi, parseUnits } from 'viem';

const USDC_ADDRESS = process.env.NEXT_PUBLIC_USDC_ADDRESS as `0x${string}`;

// ABI for reading vault address from tournament
const TOURNAMENT_INFO_ABI = [
    {
        inputs: [],
        name: 'getTournamentInfo',
        outputs: [
            { name: 'name', type: 'string' },
            { name: 'tournamentState', type: 'uint8' },
            { name: 'registeredCount', type: 'uint256' },
            { name: 'round', type: 'uint256' },
            { name: 'vaultAddress', type: 'address' },
        ],
        stateMutability: 'view',
        type: 'function',
    },
] as const;

interface UseTournamentUSDCApprovalOptions {
    tournamentAddress?: `0x${string}`;
    amountUSDC?: number;
}

export function useTournamentUSDCApproval({ tournamentAddress, amountUSDC }: UseTournamentUSDCApprovalOptions) {
    const { address } = useAccount();
    const publicClient = usePublicClient();
    const [vaultAddress, setVaultAddress] = useState<`0x${string}` | undefined>();

    // Convert USDC amount to base units (6 decimals)
    const amount = amountUSDC ? parseUnits(amountUSDC.toString(), 6) : 0n;

    // Fetch vault address from tournament contract
    useEffect(() => {
        const fetchVaultAddress = async () => {
            if (!tournamentAddress || !publicClient) {
                setVaultAddress(undefined);
                return;
            }

            try {
                const info = await publicClient.readContract({
                    address: tournamentAddress,
                    abi: TOURNAMENT_INFO_ABI,
                    functionName: 'getTournamentInfo',
                });

                // info[4] is vaultAddress
                const vault = info[4] as `0x${string}`;
                console.log('🏦 Fetched vault address:', vault);
                setVaultAddress(vault);
            } catch (error) {
                console.error('❌ Failed to fetch vault address:', error);
                setVaultAddress(undefined);
            }
        };

        fetchVaultAddress();
    }, [tournamentAddress, publicClient]);

    // Check current allowance to the vault
    const { data: allowance, refetch: refetchAllowance, isLoading: isCheckingAllowance } = useReadContract({
        address: USDC_ADDRESS,
        abi: erc20Abi,
        functionName: 'allowance',
        args: address && vaultAddress ? [address, vaultAddress] : undefined,
        query: {
            enabled: !!address && !!vaultAddress && amount > 0n,
        },
    });

    // Approve transaction
    const {
        data: approvalHash,
        writeContract,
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
            console.log('✅ Tournament approval confirmed! Refetching allowance...');
            refetchAllowance();
        }
    }, [isApprovalConfirmed, refetchAllowance]);

    // Async approve function
    const approveAsync = useCallback(async () => {
        console.log('🔵 Tournament approveAsync() called', {
            address,
            vault: vaultAddress,
            amount: amount.toString(),
        });

        if (!address || !vaultAddress || amount === 0n) {
            const error = new Error('Cannot approve: missing address, vault, or amount');
            console.error('❌', error.message);
            throw error;
        }

        // Use large approval amount for better UX
        const approvalAmount = parseUnits('1000000', 6); // 1 million USDC

        console.log('📤 Calling writeContractAsync for tournament approval to vault:', vaultAddress);

        try {
            const hash = await writeContractAsync({
                address: USDC_ADDRESS,
                abi: erc20Abi,
                functionName: 'approve',
                args: [vaultAddress, approvalAmount],
            });

            console.log('✅ Tournament approval transaction sent:', hash);
            return hash;
        } catch (error: any) {
            console.error('❌ Tournament approval transaction failed:', error);
            throw error;
        }
    }, [address, vaultAddress, amount, writeContractAsync]);

    const needsApproval = vaultAddress ? (allowance || 0n) < amount : false;

    return {
        // State
        vaultAddress,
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
