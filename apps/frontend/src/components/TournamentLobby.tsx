"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trophy, Users, Coins, Loader2, Calendar, Crown, Disc } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAccount } from "wagmi";
import { CreateTournamentWizard } from "./CreateTournamentWizard";
import { useQuery } from "@tanstack/react-query";

interface Tournament {
    id: string;
    name: string;
    status: "registration" | "running" | "finalized" | "completed" | "cancelled";
    maxPlayers: number;
    playerCount: number;
    entryFee: string;
    prizePool: string;
    currentRound: number;
    totalRounds: number;
    startTime: string | null;
    createdAt: string;
    gameType: "chess" | "checkers";
}

interface TournamentLobbyProps {
    onTournamentSelected: (tournamentId: string) => void;
}

export function TournamentLobby({ onTournamentSelected }: TournamentLobbyProps) {
    const { address } = useAccount();
    const [activeTab, setActiveTab] = useState<"upcoming" | "running" | "finished">("upcoming");

    // REFACTOR: Use React Query for data fetching to support automatic updates
    const { data: tournaments = [], isLoading: loading, error } = useQuery({
        queryKey: ['tournaments', activeTab],
        queryFn: async () => {
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
            const statusFilter = activeTab === "upcoming" ? "registration" :
                activeTab === "running" ? "running" :
                    "finalized,completed";

            const response = await fetch(`${apiUrl}/api/tournaments?status=${statusFilter}&limit=20`);

            if (!response.ok) {
                throw new Error("Failed to load tournaments");
            }

            const data = await response.json();
            return (data.data as Tournament[]) || [];
        },
        refetchOnWindowFocus: true,
        staleTime: 10000, // 10 seconds
    });

    const getStatusBadge = (status: Tournament["status"]) => {
        const variants: Record<Tournament["status"], { label: string; className: string }> = {
            registration: { label: "OPEN", className: "bg-[var(--success)] text-white" },
            running: { label: "LIVE", className: "bg-[var(--info)] text-white" },
            finalized: { label: "ENDED", className: "bg-neo-platinum text-neo-black/60" },
            completed: { label: "DONE", className: "bg-neo-platinum text-neo-black/60" },
            cancelled: { label: "VOID", className: "bg-[var(--error)] text-white" },
        };

        const variant = variants[status];
        return (
            <span className={cn("border-2 border-neo-black px-2 py-0.5 font-mono text-xs font-bold uppercase", variant.className)}>
                {variant.label}
            </span>
        );
    };

    const formatRelativeDate = (dateString: string | null) => {
        if (!dateString) return "NOW";

        const date = new Date(dateString);
        const now = new Date();
        const diffMs = date.getTime() - now.getTime();
        const diffMins = Math.floor(diffMs / (1000 * 60));
        
        // If the tournament starts within the next hour
        if (diffMins < 60) {
            if (diffMins <= 5) return "SOON";
            return `${diffMins}M`;
        }

        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            hour12: true
        }).toUpperCase();
    };

    return (
        <div id="tour-tournaments" className="space-y-4 font-mono">
            {/* Header */}
            <div className="flex items-center justify-between border-b-2 border-neo-black pb-4">
                <div>
                    <h2 className="text-lg font-bold uppercase tracking-wider">Tournament List</h2>
                    <p className="text-xs text-neo-black/60">Swiss System • 5m Timer</p>
                </div>
                <CreateTournamentWizard />
            </div>

            {/* Error Display */}
            {error && (
                <div className="border-2 border-neo-black bg-[var(--error)]/10 p-3 text-sm font-bold text-neo-black">
                    ERROR: {error instanceof Error ? error.message : "Failed to load"}
                </div>
            )}

            {/* Tabs */}
            <div className="flex gap-2">
                <BrutalistButton 
                    active={activeTab === "upcoming"} 
                    onClick={() => setActiveTab("upcoming")}
                    className="flex-1 h-10 px-0 text-xs"
                >
                    UPCOMING
                </BrutalistButton>
                <BrutalistButton 
                    active={activeTab === "running"} 
                    onClick={() => setActiveTab("running")}
                    className="flex-1 h-10 px-0 text-xs"
                >
                    LIVE
                </BrutalistButton>
                <BrutalistButton 
                    active={activeTab === "finished"} 
                    onClick={() => setActiveTab("finished")}
                    className="flex-1 h-10 px-0 text-xs"
                >
                    ARCHIVE
                </BrutalistButton>
            </div>

            <div className="mt-4 space-y-3">
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-12 border-2 border-dashed border-neo-black bg-neo-white">
                        <Loader2 className="h-8 w-8 animate-spin text-neo-black" />
                        <p className="mt-2 text-xs font-bold">LOADING DATA...</p>
                    </div>
                ) : tournaments.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 border-2 border-dashed border-neo-black bg-neo-white">
                        <Trophy className="h-10 w-10 text-neo-black/40 mb-2" />
                        <p className="text-xs font-bold text-neo-black/50">NO TOURNAMENTS FOUND</p>
                    </div>
                ) : (
                    tournaments.map((tournament) => (
                        <div
                            key={tournament.id}
                            className="group relative flex cursor-pointer flex-col gap-3 border-2 border-neo-black bg-neo-white p-3 shadow-neo-sm transition-all hover:-translate-y-1 hover:shadow-neo active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                            onClick={() => onTournamentSelected(tournament.id)}
                        >
                            {/* Top Row: Status + Name */}
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-2">
                                    {tournament.gameType === "chess" ? (
                                        <Crown className="h-4 w-4" />
                                    ) : (
                                        <Disc className="h-4 w-4" />
                                    )}
                                    <h3 className="font-bold uppercase tracking-tight line-clamp-1">{tournament.name}</h3>
                                </div>
                                {getStatusBadge(tournament.status)}
                            </div>

                            {/* Middle Grid: Stats */}
                            <div className="grid grid-cols-2 gap-2 text-xs border-y-2 border-neo-black py-2 my-1 bg-neo-platinum/30">
                                <div className="flex items-center gap-2 px-2">
                                    <Calendar className="h-3 w-3" />
                                    <span>{formatRelativeDate(tournament.startTime)}</span>
                                </div>
                                <div className="flex items-center gap-2 justify-end px-2 border-l-2 border-neo-black">
                                    <Users className="h-3 w-3" />
                                    <span>{tournament.playerCount}/{tournament.maxPlayers}</span>
                                </div>
                                <div className="flex items-center gap-2 px-2 border-t-2 border-neo-black pt-1">
                                    <Coins className="h-3 w-3" />
                                    <span>{Number(tournament.entryFee) > 0 ? `$${tournament.entryFee}` : "FREE"}</span>
                                </div>
                                <div className="flex items-center gap-2 justify-end px-2 border-l-2 border-t-2 border-neo-black pt-1">
                                    <Trophy className="h-3 w-3" />
                                    <span>${tournament.prizePool}</span>
                                </div>
                            </div>

                            {/* Action Hint */}
                            <div className="flex justify-end">
                                <span className="text-[10px] font-bold uppercase underline decoration-2 group-hover:text-neo-black/70">
                                    {tournament.status === "registration" ? "REGISTER NOW ->" : "VIEW DETAILS ->"}
                                </span>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
