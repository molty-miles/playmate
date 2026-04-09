"use client";

import { useState, useEffect, useCallback } from "react";
import { useAccount } from "wagmi";
import { usePrivy } from "@privy-io/react-auth";
import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { BrutalistInput } from "@/components/ui/neo/BrutalistInput";
import { cn } from "@/lib/utils";
import {
    Wallet,
    Copy,
    Check,
    ArrowDownLeft,
    ArrowUpRight,
    ExternalLink,
    Shield,
    Key,
    AlertCircle,
    RefreshCw
} from "lucide-react";

export function WalletManagement() {
    const { address } = useAccount();
    const { user, exportWallet } = usePrivy();
    const [balance, setBalance] = useState<number>(0);
    const [isLoadingBalance, setIsLoadingBalance] = useState(true);
    const [copied, setCopied] = useState(false);
    const [withdrawAmount, setWithdrawAmount] = useState("");
    const [withdrawAddress, setWithdrawAddress] = useState("");
    const [showExportWarning, setShowExportWarning] = useState(false);

    // Check if user logged in via social (has embedded wallet)
    const isSocialLogin = user && (user.google || user.twitter || user.discord || user.email);

    const fetchBalance = useCallback(async () => {
        if (!address) return;

        try {
            setIsLoadingBalance(true);
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/users/${address}/balance`
            );

            if (response.ok) {
                const result = await response.json();
                setBalance(result.data?.balance || 0);
            }
        } catch (error) {
            console.error("Error fetching balance:", error);
        } finally {
            setIsLoadingBalance(false);
        }
    }, [address]);

    useEffect(() => {
        fetchBalance();
    }, [fetchBalance]);

    const handleCopyAddress = async () => {
        if (!address) return;
        try {
            await navigator.clipboard.writeText(address);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (error) {
            console.error("Failed to copy:", error);
        }
    };

    const handleExportWallet = async () => {
        if (!isSocialLogin) return;
        try {
            await exportWallet();
        } catch (error) {
            console.error("Failed to export wallet:", error);
        }
    };

    const handleWithdraw = async () => {
        // TODO: Implement withdrawal logic
        console.log("Withdraw:", { amount: withdrawAmount, to: withdrawAddress });
    };

    const balanceUSDC = balance / 1_000_000;

    return (
        <div className="space-y-6">
            {/* Balance Card */}
            <div className="border-2 border-neo-black bg-neo-white p-6 shadow-neo">
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 border-2 border-neo-black bg-blue-400 dark:bg-blue-600 flex items-center justify-center shadow-neo-sm">
                            <Wallet className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <p className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black/50">Available Balance</p>
                            <p className="font-mono text-3xl font-bold text-neo-black">
                                {isLoadingBalance ? (
                                    <span className="text-lg text-neo-black/40">LOADING...</span>
                                ) : (
                                    `$${balanceUSDC.toFixed(2)}`
                                )}
                            </p>
                        </div>
                    </div>
                    <BrutalistButton 
                        onClick={fetchBalance}
                        className="h-10 w-10 p-0 rounded-none border-2 border-neo-black bg-neo-white hover:bg-neo-platinum"
                        title="Refresh Balance"
                    >
                        <RefreshCw className={cn("w-5 h-5 text-neo-black", isLoadingBalance && "animate-spin")} />
                    </BrutalistButton>
                </div>

                {/* Wallet Address */}
                <div className="p-3 border-2 border-neo-black bg-neo-platinum flex items-center justify-between gap-3">
                    <div className="flex flex-col overflow-hidden">
                        <p className="font-mono text-[10px] uppercase font-bold text-neo-black/50">Wallet Address</p>
                        <p className="font-mono text-xs md:text-sm truncate text-neo-black">
                            {address || "NOT CONNECTED"}
                        </p>
                    </div>
                    <BrutalistButton
                        className="h-8 w-8 p-0 bg-neo-white"
                        onClick={handleCopyAddress}
                    >
                        {copied ? (
                            <Check className="w-4 h-4 text-green-600 dark:text-green-400" />
                        ) : (
                            <Copy className="w-4 h-4 text-neo-black" />
                        )}
                    </BrutalistButton>
                </div>
            </div>

            {/* Deposit Section */}
            <div className="border-2 border-neo-black bg-neo-white p-6 shadow-neo">
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 border-2 border-neo-black bg-green-400 dark:bg-green-600 flex items-center justify-center shadow-neo-sm">
                        <ArrowDownLeft className="w-5 h-5 text-neo-black" />
                    </div>
                    <div>
                        <h3 className="font-mono font-bold text-lg uppercase text-neo-black">Deposit</h3>
                        <p className="font-mono text-xs text-neo-black/60">Add USDC to your account</p>
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="p-4 border-2 border-dashed border-neo-black bg-neo-platinum text-center">
                        <p className="font-mono text-xs text-neo-black/50 uppercase mb-2">Send USDC to this address</p>
                        <div className="flex items-center justify-center gap-2 bg-neo-white border-2 border-neo-black p-2 max-w-full">
                            <p className="font-mono text-xs md:text-sm truncate text-neo-black">
                                {address}
                            </p>
                            <button
                                onClick={handleCopyAddress}
                                className="ml-2 hover:opacity-70 text-neo-black"
                            >
                                {copied ? <Check className="w-4 h-4 text-green-600 dark:text-green-400" /> : <Copy className="w-4 h-4" />}
                            </button>
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <BrutalistButton className="flex-1 gap-2 bg-blue-500 dark:bg-blue-600 text-white" 
                            onClick={() => window.open("https://bridge.base.org", "_blank")}
                        >
                            <ExternalLink className="w-4 h-4" />
                            BRIDGE FROM ETHEREUM
                        </BrutalistButton>
                    </div>

                    <p className="font-mono text-[10px] text-red-500 dark:text-red-400 text-center uppercase font-bold">
                        Only send USDC on Base network. Other tokens will be lost.
                    </p>
                </div>
            </div>

            {/* Withdrawal Section */}
            <div className="border-2 border-neo-black bg-neo-white p-6 shadow-neo">
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 border-2 border-neo-black bg-orange-400 dark:bg-orange-600 flex items-center justify-center shadow-neo-sm">
                        <ArrowUpRight className="w-5 h-5 text-neo-black" />
                    </div>
                    <div>
                        <h3 className="font-mono font-bold text-lg uppercase text-neo-black">Withdraw</h3>
                        <p className="font-mono text-xs text-neo-black/60">Send USDC to another wallet</p>
                    </div>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black mb-1 block">Amount (USDC)</label>
                        <div className="relative">
                            <BrutalistInput
                                type="number"
                                value={withdrawAmount}
                                onChange={(e) => setWithdrawAmount(e.target.value)}
                                placeholder="0.00"
                            />
                            <button
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold font-mono underline hover:no-underline text-neo-black"
                                onClick={() => setWithdrawAmount(balanceUSDC.toString())}
                            >
                                MAX
                            </button>
                        </div>
                    </div>

                    <div>
                        <label className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black mb-1 block">Destination Address</label>
                        <BrutalistInput
                            type="text"
                            value={withdrawAddress}
                            onChange={(e) => setWithdrawAddress(e.target.value)}
                            placeholder="0x..."
                        />
                    </div>

                    <BrutalistButton
                        className="w-full bg-neo-black text-neo-white hover:bg-neo-black/80 dark:hover:bg-gray-200"
                        disabled={!withdrawAmount || !withdrawAddress || Number(withdrawAmount) > balanceUSDC}
                        onClick={handleWithdraw}
                    >
                        WITHDRAW USDC
                    </BrutalistButton>
                </div>
            </div>

            {/* Privy Social Login Export Options */}
            {isSocialLogin && (
                <div className="border-2 border-amber-500 bg-amber-50 dark:bg-amber-900/20 p-6 shadow-neo">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 border-2 border-amber-500 bg-amber-200 dark:bg-amber-800 flex items-center justify-center shadow-neo-sm">
                            <Key className="w-5 h-5 text-amber-900 dark:text-amber-100" />
                        </div>
                        <div>
                            <h3 className="font-mono font-bold text-lg uppercase text-amber-900 dark:text-amber-400">Wallet Backup</h3>
                            <p className="font-mono text-xs text-amber-700 dark:text-amber-500">Export your embedded wallet</p>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="p-4 border-2 border-amber-500 bg-neo-white">
                            <div className="flex items-start gap-3">
                                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-500 mt-0.5" />
                                <div>
                                    <p className="font-mono text-sm font-bold text-amber-900 dark:text-amber-600">
                                        Your wallet was created via social login
                                    </p>
                                    <p className="font-mono text-xs text-amber-700 dark:text-amber-600 mt-1">
                                        Export your private key to use with other wallets or for backup.
                                        Keep your private key safe and never share it.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <BrutalistButton
                            className="w-full gap-2 bg-amber-500 text-white border-amber-900 hover:bg-amber-600"
                            onClick={() => setShowExportWarning(true)}
                        >
                            <Shield className="w-4 h-4" />
                            EXPORT PRIVATE KEY
                        </BrutalistButton>
                    </div>

                    {/* Export Warning Modal */}
                    {showExportWarning && (
                        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center bg-neo-black/60 p-4">
                            <div className="w-full max-w-sm border-2 border-neo-black bg-neo-white shadow-[6px_6px_0px_0px_var(--neo-black)] overflow-hidden font-mono">
                                <div className="bg-[var(--error)] px-6 py-3 flex items-center gap-3 border-b-2 border-neo-black">
                                    <AlertCircle className="w-5 h-5 text-white flex-shrink-0" />
                                    <h3 className="font-mono font-bold text-xs uppercase tracking-[0.2em] text-white">
                                        Security Warning
                                    </h3>
                                </div>
                                <div className="p-6">

                                <p className="font-sans text-sm text-neo-black mb-6 leading-relaxed">
                                    Your private key gives full access to your wallet. Anyone with this key
                                    can transfer all your funds. Never share it with anyone.
                                </p>

                                <div className="flex gap-3">
                                    <BrutalistButton
                                        className="flex-1 bg-neo-white text-neo-black"
                                        onClick={() => setShowExportWarning(false)}
                                    >
                                        CANCEL
                                    </BrutalistButton>
                                    <BrutalistButton
                                        className="flex-1 bg-[var(--error)] text-white border-neo-black hover:opacity-90"
                                        onClick={() => {
                                            setShowExportWarning(false);
                                            handleExportWallet();
                                        }}
                                    >
                                        I UNDERSTAND, EXPORT
                                    </BrutalistButton>
                                </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
