"use client";

import { useState, useEffect, useCallback } from "react";
import { useAccount } from "wagmi";
import { Game } from "@onchain-checkers/shared-types";
import { useExistingSocket } from "@/lib/useSocket";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
    TrendingUp,
    TrendingDown,
    Trophy,
    Target,
    Flame,
    DollarSign
} from "lucide-react";

interface UserStats {
    userId?: string;
    totalGames: number;
    totalWins: number;
    totalLosses: number;
    winRate: number;
    totalEarned: number;
    currentStreak: number;
    longestStreak: number;
    recentGames: Game[];
}



export function PerformanceStats() {
    const { address } = useAccount();
    const { socket, isConnected } = useExistingSocket();
    const [stats, setStats] = useState<UserStats>({
        totalGames: 0,
        totalWins: 0,
        totalLosses: 0,
        winRate: 0,
        totalEarned: 0,
        currentStreak: 0,
        longestStreak: 0,
        recentGames: [],
    });
    const [isLoading, setIsLoading] = useState(true);

    const fetchStats = useCallback(async () => {
        if (!address) return;

        try {
            setIsLoading(true);
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/users/${address}/stats`
            );

            if (response.ok) {
                const result = await response.json();
                const data = result.data || {};
                setStats((prevStats) => ({
                    ...prevStats,
                    ...data,
                    recentGames: data.recentGames || [],
                }));
            }
        } catch (error) {
            console.error("Error fetching stats:", error);
        } finally {
            setIsLoading(false);
        }
    }, [address]);

    useEffect(() => {
        fetchStats();
    }, [fetchStats]);

    // Refresh stats on game_ended
    useEffect(() => {
        if (!socket || !isConnected) return;

        const handleGameEnded = () => {
            fetchStats();
        };

        socket.on("game_ended", handleGameEnded);
        return () => {
            socket.off("game_ended", handleGameEnded);
        };
    }, [socket, isConnected, fetchStats]);

    const winRate = stats.totalGames > 0
        ? Math.round((stats.totalWins / stats.totalGames) * 100)
        : 0;



    if (isLoading) {
        return (
            <Card className="p-6">
                <div className="flex items-center justify-center py-8">
                    <div className="w-8 h-8 border-4 border-[color:var(--divider)] border-t-[color:var(--text-accent)] rounded-full animate-spin" />
                </div>
            </Card>
        );
    }

    return (
        <div className="space-y-6">
            {/* Horizontally Scrollable Stats Cards */}
            <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible">
                {/* Wins */}
                <Card className="p-4 sm:p-5 flex-shrink-0 min-w-[180px] lg:min-w-0 transition-all hover:border-[color:var(--text-accent)]/30 hover:shadow-lg">
                    <div className="flex items-center justify-between">
                        <div className="space-y-1">
                            <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--text-muted)] sm:text-sm">
                                Total Wins
                            </p>
                            <p className="text-2xl font-semibold text-[color:var(--text-primary)] sm:text-3xl">
                                {stats.totalWins}
                            </p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-500/18 shadow-soft sm:h-12 sm:w-12">
                            <Trophy className="h-5 w-5 sm:h-6 sm:w-6 text-green-500" />
                        </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-xs text-[color:var(--text-muted)]">
                        <TrendingUp className="h-3 w-3 text-green-500" />
                        Victory count
                    </div>
                </Card>

                {/* Losses */}
                <Card className="p-4 sm:p-5 flex-shrink-0 min-w-[180px] lg:min-w-0 transition-all hover:border-[color:var(--text-accent)]/30 hover:shadow-lg">
                    <div className="flex items-center justify-between">
                        <div className="space-y-1">
                            <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--text-muted)] sm:text-sm">
                                Total Losses
                            </p>
                            <p className="text-2xl font-semibold text-[color:var(--text-primary)] sm:text-3xl">
                                {stats.totalLosses}
                            </p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/18 shadow-soft sm:h-12 sm:w-12">
                            <Target className="h-5 w-5 sm:h-6 sm:w-6 text-red-400" />
                        </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-xs text-[color:var(--text-muted)]">
                        <TrendingDown className="h-3 w-3 text-red-400" />
                        Defeat count
                    </div>
                </Card>

                {/* Win Rate */}
                <Card className="p-4 sm:p-5 flex-shrink-0 min-w-[180px] lg:min-w-0 transition-all hover:border-[color:var(--text-accent)]/30 hover:shadow-lg">
                    <div className="flex items-center justify-between">
                        <div className="space-y-1">
                            <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--text-muted)] sm:text-sm">
                                Win Rate
                            </p>
                            <p className="text-2xl font-semibold text-[color:var(--text-primary)] sm:text-3xl">
                                {winRate}%
                            </p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/18 shadow-soft sm:h-12 sm:w-12">
                            <Target className="h-5 w-5 sm:h-6 sm:w-6 text-blue-400" />
                        </div>
                    </div>
                    <div className="mt-3">
                        <div className="h-1.5 rounded-full bg-[color:var(--surface-muted)] overflow-hidden">
                            <div
                                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                                style={{ width: `${winRate}%` }}
                            />
                        </div>
                    </div>
                </Card>

                {/* Current Streak */}
                <Card className="p-4 sm:p-5 flex-shrink-0 min-w-[180px] lg:min-w-0 transition-all hover:border-[color:var(--text-accent)]/30 hover:shadow-lg">
                    <div className="flex items-center justify-between">
                        <div className="space-y-1">
                            <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--text-muted)] sm:text-sm">
                                Current Streak
                            </p>
                            <p className="text-2xl font-semibold text-[color:var(--text-primary)] sm:text-3xl">
                                {stats.currentStreak}
                            </p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/18 shadow-soft sm:h-12 sm:w-12">
                            <Flame className="h-5 w-5 sm:h-6 sm:w-6 text-orange-500" />
                        </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-xs text-[color:var(--text-muted)]">
                        <span className="h-2 w-2 rounded-full bg-orange-500" />
                        Win streak
                    </div>
                </Card>

                {/* Total Earnings */}
                <Card className="p-4 sm:p-5 flex-shrink-0 min-w-[180px] lg:min-w-0 transition-all hover:border-[color:var(--text-accent)]/30 hover:shadow-lg">
                    <div className="flex items-center justify-between">
                        <div className="space-y-1">
                            <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--text-muted)] sm:text-sm">
                                Total Earnings
                            </p>
                            <p className="text-2xl font-semibold text-[color:var(--text-primary)] sm:text-3xl">
                                ${(stats.totalEarned / 1_000_000).toFixed(2)}
                            </p>
                        </div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 shadow-soft sm:h-12 sm:w-12">
                            <DollarSign className="h-5 w-5 sm:h-6 sm:w-6 text-purple-500" />
                        </div>
                    </div>
                    <div className="mt-3 text-xs uppercase tracking-wide text-[color:var(--text-muted)]">
                        USDC
                    </div>
                </Card>
            </div>
        </div>
    );
}
