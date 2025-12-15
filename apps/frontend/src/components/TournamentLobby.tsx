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
            registration: { label: "Open", className: "bg-green-500/20 text-green-400 border-green-500/30" },
            running: { label: "Live", className: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
            finalized: { label: "Ended", className: "bg-gray-500/20 text-gray-400 border-gray-500/30" },
            completed: { label: "Completed", className: "bg-purple-500/20 text-purple-400 border-purple-500/30" },
            cancelled: { label: "Cancelled", className: "bg-red-500/20 text-red-400 border-red-500/30" },
        };

        const variant = variants[status];
        return (
            <Badge variant="outline" className={cn("text-xs font-semibold", variant.className)}>
                {variant.label}
            </Badge>
        );
    };

    const formatDate = (dateString: string | null) => {
        if (!dateString) return "TBD";
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return "TBD";
        return date.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    };

    return (
        <div className="space-y-4">
            {/* Header */}
            <Card className="glass border-[color:var(--border)]">
                <CardHeader className="pb-3 pt-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Trophy className="h-5 w-5 text-yellow-500" />
                            <CardTitle className="text-lg">Tournaments</CardTitle>
                        </div>
                        <CreateTournamentWizard />
                    </div>
                    <CardDescription className="text-xs">
                        Compete in Swiss-system tournaments with 5-minute move timers
                    </CardDescription>
                </CardHeader>
            </Card>

            {/* Error Display */}
            {error && (
                <Card className="border border-[var(--error)]/60">
                    <CardContent className="flex items-center gap-3 py-3 text-sm font-medium text-white">
                        <span className="flex h-2 w-2 rounded-full bg-red-400 animate-pulse" />
                        {error}
                    </CardContent>
                </Card>
            )}

            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
                <TabsList className="grid w-full grid-cols-3 glass">
                    <TabsTrigger value="upcoming" className="text-xs">
                        Upcoming
                    </TabsTrigger>
                    <TabsTrigger value="running" className="text-xs">
                        Running
                    </TabsTrigger>
                    <TabsTrigger value="finished" className="text-xs">
                        Finished
                    </TabsTrigger>
                </TabsList>

                <TabsContent value={activeTab} className="mt-4 space-y-3">
                    {loading ? (
                        <Card className="glass">
                            <CardContent className="flex items-center justify-center py-12">
                                <Loader2 className="h-8 w-8 animate-spin text-[color:var(--text-muted)]" />
                            </CardContent>
                        </Card>
                    ) : tournaments.length === 0 ? (
                        <Card className="glass">
                            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                                <Trophy className="h-12 w-12 text-[color:var(--text-muted)] mb-3" />
                                <p className="text-sm text-[color:var(--text-muted)]">
                                    No tournaments found
                                </p>
                            </CardContent>
                        </Card>
                    ) : (
                        tournaments.map((tournament) => (
                            <Card
                                key={tournament.id}
                                className="glass hover:border-[color:var(--success)]/50 transition-all cursor-pointer"
                                onClick={() => onTournamentSelected(tournament.id)}
                            >
                                <CardHeader className="pb-2 pt-3">
                                    <div className="flex items-start justify-between">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2 mb-1">
                                                <CardTitle className="text-base">{tournament.name}</CardTitle>
                                                {getStatusBadge(tournament.status)}
                                            </div>
                                            <CardDescription className="text-xs">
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
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="pt-0 pb-3">
                                    <div className="grid grid-cols-2 gap-2 text-xs">
                                        <div className="flex items-center gap-1.5 text-[color:var(--text-muted)]">
                                            <Users className="h-3.5 w-3.5" />
                                            <span>{tournament.playerCount}/{tournament.maxPlayers} players</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[color:var(--text-muted)]">
                                            <Coins className="h-3.5 w-3.5" />
                                            <span>{Number(tournament.entryFee) > 0 ? `${tournament.entryFee} entry` : "Free entry"}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[color:var(--text-muted)]">
                                            <Trophy className="h-3.5 w-3.5 text-yellow-500" />
                                            <span>${tournament.prizePool} pool</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[color:var(--text-muted)]">
                                            {tournament.gameType === "chess" ? (
                                                <Crown className="h-3.5 w-3.5 text-blue-500" />
                                            ) : (
                                                <Disc className="h-3.5 w-3.5 text-red-500" />
                                            )}
                                            <span>{tournament.gameType === "chess" ? "Chess" : "Checkers"}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[color:var(--text-muted)] col-span-2">
                                            <Calendar className="h-3.5 w-3.5" />
                                            <span>Starts: {formatDate(tournament.startTime)}</span>
                                        </div>
                                    </div>

                                    {tournament.status === "registration" && (
                                        <Button
                                            size="sm"
                                            className="w-full mt-3 font-semibold bg-[color:var(--success)] hover:brightness-105"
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
                                            className="w-full mt-3 font-semibold"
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
