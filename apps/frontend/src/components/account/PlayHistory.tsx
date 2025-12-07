"use client";

import { useState, useEffect, useCallback } from "react";
import { useAccount } from "wagmi";
import { Game, GameStatus } from "@onchain-checkers/shared-types";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
    Trophy,
    X,
    Clock,
    ArrowUpRight,
    ArrowDownLeft,
    Gamepad2,
    Wallet,
    Loader2
} from "lucide-react";

interface Transaction {
    id: string;
    type: "deposit" | "withdrawal";
    amount: string;
    status: "pending" | "completed" | "failed";
    txHash?: string;
    createdAt: string;
}

interface HistoryItem {
    id: string;
    type: "game" | "deposit" | "withdrawal";
    data: Game | Transaction;
    timestamp: string;
}

export function PlayHistory() {
    const { address } = useAccount();
    const [games, setGames] = useState<Game[]>([]);
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [isLoadingGames, setIsLoadingGames] = useState(true);
    const [isLoadingTransactions, setIsLoadingTransactions] = useState(true);
    const [userId, setUserId] = useState<string | null>(null);

    const fetchGames = useCallback(async () => {
        if (!address) return;

        try {
            setIsLoadingGames(true);
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/users/${address}/stats`
            );

            if (response.ok) {
                const result = await response.json();
                const data = result.data || {};
                setGames(data.recentGames || []);
                setUserId(data.userId || null);
            }
        } catch (error) {
            console.error("Error fetching games:", error);
        } finally {
            setIsLoadingGames(false);
        }
    }, [address]);

    const fetchTransactions = useCallback(async () => {
        if (!address) return;

        try {
            setIsLoadingTransactions(true);
            // Note: This endpoint may need to be implemented on backend
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/users/${address}/transactions`
            );

            if (response.ok) {
                const result = await response.json();
                setTransactions(result.data || []);
            }
        } catch (error) {
            // Transactions endpoint might not exist yet
            console.log("Transactions not available:", error);
            setTransactions([]);
        } finally {
            setIsLoadingTransactions(false);
        }
    }, [address]);

    useEffect(() => {
        fetchGames();
        fetchTransactions();
    }, [fetchGames, fetchTransactions]);

    const getTimeSince = (timestamp: string) => {
        try {
            const date = new Date(timestamp);
            const now = Date.now();
            const diff = now - date.getTime();

            if (diff < 3600000) {
                const mins = Math.floor(diff / 60000);
                return `${mins} min ago`;
            }
            if (diff < 86400000) {
                const hours = Math.floor(diff / 3600000);
                return `${hours}h ago`;
            }
            if (diff < 604800000) {
                const days = Math.floor(diff / 86400000);
                return `${days}d ago`;
            }
            return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        } catch {
            return "—";
        }
    };

    const renderGameCard = (game: Game) => {
        const isWin = game.winner_id === userId || game.winner_id === address;
        // Check for draw - no winner and game is completed (not DRAW status as it doesn't exist)
        const isDraw = !game.winner_id && game.status === GameStatus.COMPLETED;
        const opponent = game.player1_id === userId || game.player1_id === address
            ? game.player2_id
            : game.player1_id;
        const stakeAmount = Number(game.stake) / 1_000_000;

        return (
            <div
                key={game.id}
                className="flex items-center justify-between p-4 rounded-xl border border-[color:var(--card-border)] bg-[color:var(--card-bg)] hover:bg-[color:var(--surface-elevated)] transition-colors"
            >
                <div className="flex items-center gap-3">
                    <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center",
                        isDraw
                            ? "bg-gray-500/20"
                            : isWin
                                ? "bg-green-500/20"
                                : "bg-red-500/20"
                    )}>
                        {isDraw ? (
                            <div className="w-5 h-5 rounded-full border-2 border-gray-400" />
                        ) : isWin ? (
                            <Trophy className="w-5 h-5 text-green-500" />
                        ) : (
                            <X className="w-5 h-5 text-red-400" />
                        )}
                    </div>
                    <div>
                        <p className="text-sm font-medium text-[color:var(--text-primary)]">
                            vs {opponent ? `${opponent.slice(0, 6)}...${opponent.slice(-4)}` : "Unknown"}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                            <Gamepad2 className="w-3 h-3 text-[color:var(--text-muted)]" />
                            <span className="text-xs text-[color:var(--text-muted)]">
                                {game.game_type || "Checkers"}
                            </span>
                            <span className="text-xs text-[color:var(--text-muted)]">•</span>
                            <Clock className="w-3 h-3 text-[color:var(--text-muted)]" />
                            <span className="text-xs text-[color:var(--text-muted)]">
                                {getTimeSince(typeof game.created_at === 'string' ? game.created_at : game.created_at.toISOString())}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="text-right">
                    <p className={cn(
                        "text-lg font-bold",
                        isDraw
                            ? "text-gray-400"
                            : isWin
                                ? "text-green-500"
                                : "text-red-400"
                    )}>
                        {isDraw ? "$0" : isWin ? `+$${stakeAmount.toFixed(0)}` : `-$${stakeAmount.toFixed(0)}`}
                    </p>
                    <p className={cn(
                        "text-xs",
                        isDraw
                            ? "text-gray-400"
                            : isWin
                                ? "text-green-500"
                                : "text-red-400"
                    )}>
                        {isDraw ? "Draw" : isWin ? "Won" : "Lost"}
                    </p>
                </div>
            </div>
        );
    };

    const renderTransactionCard = (tx: Transaction) => {
        const isDeposit = tx.type === "deposit";
        const amount = Number(tx.amount) / 1_000_000;

        return (
            <div
                key={tx.id}
                className="flex items-center justify-between p-4 rounded-xl border border-[color:var(--card-border)] bg-[color:var(--card-bg)] hover:bg-[color:var(--surface-elevated)] transition-colors"
            >
                <div className="flex items-center gap-3">
                    <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center",
                        isDeposit ? "bg-green-500/20" : "bg-orange-500/20"
                    )}>
                        {isDeposit ? (
                            <ArrowDownLeft className="w-5 h-5 text-green-500" />
                        ) : (
                            <ArrowUpRight className="w-5 h-5 text-orange-500" />
                        )}
                    </div>
                    <div>
                        <p className="text-sm font-medium text-[color:var(--text-primary)]">
                            {isDeposit ? "Deposit" : "Withdrawal"}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                            <span className={cn(
                                "text-xs px-1.5 py-0.5 rounded",
                                tx.status === "completed"
                                    ? "bg-green-500/20 text-green-500"
                                    : tx.status === "pending"
                                        ? "bg-yellow-500/20 text-yellow-500"
                                        : "bg-red-500/20 text-red-500"
                            )}>
                                {tx.status}
                            </span>
                            <span className="text-xs text-[color:var(--text-muted)]">
                                {getTimeSince(tx.createdAt)}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="text-right">
                    <p className={cn(
                        "text-lg font-bold",
                        isDeposit ? "text-green-500" : "text-orange-500"
                    )}>
                        {isDeposit ? "+" : "-"}${amount.toFixed(2)}
                    </p>
                    {tx.txHash && (
                        <a
                            href={`https://basescan.org/tx/${tx.txHash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-[color:var(--text-accent)] hover:underline"
                        >
                            View tx
                        </a>
                    )}
                </div>
            </div>
        );
    };

    const isLoading = isLoadingGames || isLoadingTransactions;

    return (
        <Card className="p-6">
            <h3 className="text-lg font-semibold text-[color:var(--text-primary)] mb-4">
                History
            </h3>

            <Tabs defaultValue="all" className="w-full">
                <TabsList className="grid w-full grid-cols-3 mb-4">
                    <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
                    <TabsTrigger value="games" className="text-xs gap-1">
                        <Gamepad2 className="w-3 h-3" />
                        Games
                    </TabsTrigger>
                    <TabsTrigger value="transactions" className="text-xs gap-1">
                        <Wallet className="w-3 h-3" />
                        Wallet
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="all" className="space-y-3">
                    {isLoading ? (
                        <div className="flex items-center justify-center py-8">
                            <Loader2 className="w-6 h-6 animate-spin text-[color:var(--text-muted)]" />
                        </div>
                    ) : games.length === 0 && transactions.length === 0 ? (
                        <div className="text-center py-8">
                            <div className="w-12 h-12 rounded-xl bg-[color:var(--surface-muted)] flex items-center justify-center mx-auto mb-3">
                                <Clock className="w-6 h-6 text-[color:var(--text-muted)]" />
                            </div>
                            <p className="text-[color:var(--text-secondary)]">No history yet</p>
                            <p className="text-sm text-[color:var(--text-muted)]">Your games and transactions will appear here</p>
                        </div>
                    ) : (
                        <>
                            {games.slice(0, 5).map(renderGameCard)}
                            {transactions.slice(0, 3).map(renderTransactionCard)}
                        </>
                    )}
                </TabsContent>

                <TabsContent value="games" className="space-y-3">
                    {isLoadingGames ? (
                        <div className="flex items-center justify-center py-8">
                            <Loader2 className="w-6 h-6 animate-spin text-[color:var(--text-muted)]" />
                        </div>
                    ) : games.length === 0 ? (
                        <div className="text-center py-8">
                            <div className="w-12 h-12 rounded-xl bg-[color:var(--surface-muted)] flex items-center justify-center mx-auto mb-3">
                                <Gamepad2 className="w-6 h-6 text-[color:var(--text-muted)]" />
                            </div>
                            <p className="text-[color:var(--text-secondary)]">No games played yet</p>
                            <p className="text-sm text-[color:var(--text-muted)]">Start playing to see your game history</p>
                        </div>
                    ) : (
                        games.map(renderGameCard)
                    )}
                </TabsContent>

                <TabsContent value="transactions" className="space-y-3">
                    {isLoadingTransactions ? (
                        <div className="flex items-center justify-center py-8">
                            <Loader2 className="w-6 h-6 animate-spin text-[color:var(--text-muted)]" />
                        </div>
                    ) : transactions.length === 0 ? (
                        <div className="text-center py-8">
                            <div className="w-12 h-12 rounded-xl bg-[color:var(--surface-muted)] flex items-center justify-center mx-auto mb-3">
                                <Wallet className="w-6 h-6 text-[color:var(--text-muted)]" />
                            </div>
                            <p className="text-[color:var(--text-secondary)]">No transactions yet</p>
                            <p className="text-sm text-[color:var(--text-muted)]">Your deposits and withdrawals will appear here</p>
                        </div>
                    ) : (
                        transactions.map(renderTransactionCard)
                    )}
                </TabsContent>
            </Tabs>
        </Card>
    );
}
