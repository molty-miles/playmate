"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trophy, Users, Clock, Coins, Loader2, Calendar, Crown, Disc } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAccount } from "wagmi";
import { CreateTournamentWizard } from "./CreateTournamentWizard";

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
    const [tournaments, setTournaments] = useState<Tournament[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [activeTab, setActiveTab] = useState<"upcoming" | "running" | "finished">("upcoming");

    useEffect(() => {
        loadTournaments();
    }, [activeTab]);

    const loadTournaments = async () => {
        try {
            setLoading(true);
            setError("");

            const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
            const statusFilter = activeTab === "upcoming" ? "registration" :
                activeTab === "running" ? "running" :
                    "finalized,completed";

            const response = await fetch(`${apiUrl}/api/tournaments?status=${statusFilter}&limit=20`);

            if (!response.ok) {
                throw new Error("Failed to load tournaments");
            }

            const data = await response.json();
            setTournaments(data.data || []);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to load tournaments");
        } finally {
            setLoading(false);
        }
    };

    const getStatusBadge = (status: Tournament["status"]) => {
        const variants: Record<Tournament["status"], { label: string; className: string }> = {
            registration: { label: "Open", className: "bg-green-500/20 text-green-400 border-green-500/40" },
            running: { label: "Live", className: "bg-blue-500/20 text-blue-400 border-blue-500/40" },
            finalized: { label: "Ended", className: "bg-gray-500/20 text-gray-400 border-gray-500/40" },
            completed: { label: "Completed", className: "bg-purple-500/20 text-purple-400 border-purple-500/40" },
            cancelled: { label: "Cancelled", className: "bg-red-500/20 text-red-400 border-red-500/40" },
        };

        const variant = variants[status];
        return (
            <Badge variant="outline" className={cn("text-xs font-semibold", variant.className)}>
                {variant.label}
            </Badge>
        );
    };

    const formatRelativeDate = (dateString: string | null) => {
        if (!dateString) return "Starting now";
        
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = date.getTime() - now.getTime();
        const diffMins = Math.floor(diffMs / (1000 * 60));
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        // If the tournament starts within the next hour
        if (diffMins < 60) {
            if (diffMins <= 5) return "Starting very soon";
            return `Starts in ${diffMins}m`;
        }

        // If the tournament starts within the next 24 hours
        if (diffHours < 24) {
            return `Starts in ${diffHours}h ${diffMins % 60}m`;
        }

        // If it's today
        if (diffDays === 0) {
            return `Today at ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`;
        }

        // If it's tomorrow
        if (diffDays === 1) {
            return `Tomorrow at ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`;
        }

        // If it's within the next week
        if (diffDays < 7) {
            return `${date.toLocaleDateString('en-US', { weekday: 'short' })} at ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`;
        }

        // Default to a readable date format for future dates
        return date.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric',
            hour: 'numeric', 
            minute: '2-digit', 
            hour12: true 
        });
    };

    return (
        <div className="space-y-4">
            {/* Header */}
            <Card className="bg-zinc-900 border-zinc-700 border rounded-xl">
                <CardHeader className="pb-4 pt-5 px-5">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Trophy className="h-5 w-5 text-yellow-500" />
                            <CardTitle className="text-xl text-white font-bold">Tournaments</CardTitle>
                        </div>
                        <CreateTournamentWizard />
                    </div>
                    <CardDescription className="text-sm text-zinc-400 mt-1">
                        Compete in Swiss-system tournaments with 5-minute move timers
                    </CardDescription>
                </CardHeader>
            </Card>

            {/* Error Display */}
            {error && (
                <Card className="border border-red-500/60 bg-red-500/10 rounded-xl">
                    <CardContent className="flex items-center gap-3 py-4 px-5">
                        <div className="flex h-2 w-2 rounded-full bg-red-400 animate-pulse" />
                        <p className="text-sm font-medium text-red-400">{error}</p>
                    </CardContent>
                </Card>
            )}

            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
                <TabsList className="grid w-full grid-cols-3 bg-zinc-800 border border-zinc-700">
                    <TabsTrigger value="upcoming" className="text-sm data-[state=active]:bg-zinc-700 data-[state=active]:text-white">
                        Upcoming
                    </TabsTrigger>
                    <TabsTrigger value="running" className="text-sm data-[state=active]:bg-zinc-700 data-[state=active]:text-white">
                        Running
                    </TabsTrigger>
                    <TabsTrigger value="finished" className="text-sm data-[state=active]:bg-zinc-700 data-[state=active]:text-white">
                        Finished
                    </TabsTrigger>
                </TabsList>

                <TabsContent value={activeTab} className="mt-4 space-y-3">
                    {loading ? (
                        <Card className="bg-zinc-900 border-zinc-700 border rounded-xl">
                            <CardContent className="flex items-center justify-center py-16">
                                <div className="flex items-center gap-3">
                                    <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
                                    <p className="text-sm text-zinc-400">Loading tournaments...</p>
                                </div>
                            </CardContent>
                        </Card>
                    ) : tournaments.length === 0 ? (
                        <Card className="bg-zinc-900 border-zinc-700 border rounded-xl">
                            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                                <Trophy className="h-12 w-12 text-zinc-500 mb-4" />
                                <p className="text-sm text-zinc-400 mb-1">No tournaments found</p>
                                <p className="text-xs text-zinc-500">Check back later for upcoming tournaments</p>
                            </CardContent>
                        </Card>
                    ) : (
                        tournaments.map((tournament) => (
                            <Card
                                key={tournament.id}
                                className="bg-zinc-900 border-zinc-700 border rounded-xl hover:border-[color:var(--success)]/50 transition-all cursor-pointer p-0"
                                onClick={() => onTournamentSelected(tournament.id)}
                            >
                                <CardHeader className="pb-3 pt-5 px-5">
                                    <div className="flex items-start justify-between mb-2">
                                        <CardTitle className="text-lg font-bold text-white leading-tight">
                                            {tournament.name}
                                        </CardTitle>
                                        {getStatusBadge(tournament.status)}
                                    </div>
                                    <CardDescription className="text-sm text-zinc-400">
                                        {tournament.status === "running" && (
                                            <span>Round {tournament.currentRound} of {tournament.totalRounds}</span>
                                        )}
                                        {tournament.status === "registration" && (
                                            <span>Registration open</span>
                                        )}
                                        {(tournament.status === "finalized" || tournament.status === "completed") && (
                                            <span>Tournament ended</span>
                                        )}
                                    </CardDescription>
                                </CardHeader>

                                <CardContent className="px-5 pb-5">
                                    {/* Middle Row - Flex Layout */}
                                    <div className="flex items-start justify-between mb-4">
                                        {/* Left side - Logistics */}
                                        <div className="flex-1 space-y-2">
                                            <div className="flex items-center gap-2 text-zinc-400">
                                                <Calendar className="h-4 w-4" />
                                                <span className="text-sm">{formatRelativeDate(tournament.startTime)}</span>
                                            </div>
                                            <div className="flex items-center gap-2 text-zinc-400">
                                                <Users className="h-4 w-4" />
                                                <span className="text-sm">{tournament.playerCount}/{tournament.maxPlayers} players</span>
                                            </div>
                                        </div>

                                        {/* Right side - Financials (Important stuff) */}
                                        <div className="text-right space-y-2">
                                            <div className="flex items-center gap-2 justify-end">
                                                <Trophy className="h-4 w-4 text-yellow-500" />
                                                <span className="text-sm font-semibold text-white">${tournament.prizePool}</span>
                                            </div>
                                            <div className="flex items-center gap-2 justify-end">
                                                <Coins className="h-4 w-4" />
                                                <span className="text-sm font-semibold text-white">
                                                    {Number(tournament.entryFee) > 0 ? `${tournament.entryFee} entry` : "Free"}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Game Type */}
                                    <div className="flex items-center gap-2 mb-4 text-zinc-400">
                                        {tournament.gameType === "chess" ? (
                                            <Crown className="h-4 w-4 text-blue-500" />
                                        ) : (
                                            <Disc className="h-4 w-4 text-red-500" />
                                        )}
                                        <span className="text-sm">{tournament.gameType === "chess" ? "Chess" : "Checkers"}</span>
                                    </div>

                                    {/* Action Buttons */}
                                    {tournament.status === "registration" && (
                                        <Button
                                            size="sm"
                                            className="w-full h-10 font-semibold bg-[color:var(--success)] hover:brightness-105 rounded-xl"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onTournamentSelected(tournament.id);
                                            }}
                                        >
                                            Register Now
                                        </Button>
                                    )}

                                    {tournament.status === "running" && (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            className="w-full h-10 font-semibold rounded-xl border-zinc-600 text-zinc-300 hover:bg-zinc-800"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onTournamentSelected(tournament.id);
                                            }}
                                        >
                                            View Live
                                        </Button>
                                    )}
                                </CardContent>
                            </Card>
                        ))
                    )}
                </TabsContent>
            </Tabs>
        </div>
    );
}
