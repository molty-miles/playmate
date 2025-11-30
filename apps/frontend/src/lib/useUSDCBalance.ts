/**
 * Hook to check USDC balance
 */

import { useAccount, useReadContract } from 'wagmi';
import { erc20Abi, formatUnits } from 'viem';

const USDC_ADDRESS = process.env.NEXT_PUBLIC_USDC_ADDRESS as `0x${string}`;

export function useUSDCBalance() {
    const { address } = useAccount();

    const { data: balance, refetch, isLoading } = useReadContract({
        address: USDC_ADDRESS,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: address ? [address] : undefined,
        query: {
            enabled: !!address,
        },
    });

    const balanceUSDC = balance ? Number(formatUnits(balance, 6)) : 0;

    return {
        balance: balance || 0n,
        balanceUSDC,
        refetch,
        isLoading,
        hasBalance: (balance || 0n) > 0n,
    };
}
