"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Swords, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface Match {
    id: string;
    round: number;
    matchIndex: number;
    playerA: string;
    playerB: string | null;
    result: "pending" | "player_a_wins" | "player_b_wins" | "draw";
    gameId: string | null;
}

interface PairingsViewProps {
    tournamentId: string;
    onMatchSelected: (matchId: string) => void;
}

export function PairingsView({ tournamentId, onMatchSelected }: PairingsViewProps) {
    const [matches, setMatches] = useState<Match[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectedRound, setSelectedRound] = useState<number>(1);
    const [maxRound, setMaxRound] = useState<number>(1);

    const loadMatches = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
            const response = await fetch(
                `${apiUrl}/api/tournaments/${tournamentId}/matches?round=${selectedRound}`
            );

            if (!response.ok) {
                throw new Error("Failed to load matches");
            }

            const data = await response.json();
            const matchesData = data.data || [];
            setMatches(matchesData);

            // Calculate max round
            if (matchesData.length > 0) {
                const rounds = matchesData.map((m: Match) => m.round);
                setMaxRound(Math.max(...rounds));
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to load matches");
        } finally {
            setLoading(false);
        }
    }, [tournamentId, selectedRound]);

    useEffect(() => {
        loadMatches();
    }, [loadMatches]);

    const getResultBadge = (result: Match["result"]) => {
        const variants: Record<Match["result"], { label: string; className: string }> = {
            pending: { label: "Pending", className: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" },
            player_a_wins: { label: "White Wins", className: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
            player_b_wins: { label: "Black Wins", className: "bg-purple-500/20 text-purple-400 border-purple-500/30" },
            draw: { label: "Draw", className: "bg-gray-500/20 text-gray-400 border-gray-500/30" },
        };

        const variant = variants[result];
        return (
            <Badge variant="outline" className={cn("text-xs font-semibold", variant.className)}>
                {variant.label}
            </Badge>
        );
    };

    const formatAddress = (address: string | null) => {
        if (!address) return "BYE";
        return `${address.slice(0, 6)}...${address.slice(-4)}`;
    };

    if (loading) {
        return (
            <Card className="glass">
                <CardContent className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-[color:var(--text-muted)]" />
                </CardContent>
            </Card>
        );
    }

    if (error) {
        return (
            <Card className="border border-[color:var(--error)]/60 bg-[color:var(--error)]/5">
                <CardContent className="flex items-center gap-3 py-3 text-sm font-medium text-[color:var(--error)]">
                    <span className="flex h-2 w-2 rounded-full bg-[color:var(--error)] animate-pulse" />
                    {error}
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="space-y-3">
            {/* Round Selector */}
            {maxRound > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-2">
                    {Array.from({ length: maxRound }, (_, i) => i + 1).map((round) => (
                        <Button
                            key={round}
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedRound(round)}
                            className={cn(
                                "shrink-0",
                                selectedRound === round && "bg-[color:var(--success)] text-white border-transparent"
                            )}
                        >
                            Round {round}
                        </Button>
                    ))}
                </div>
            )}

            {/* Matches */}
            <Card className="glass">
                <CardHeader className="pb-3 pt-4">
                    <CardTitle className="text-sm">Round {selectedRound} Pairings</CardTitle>
                </CardHeader>
                <CardContent className="pt-0 pb-3">
                    {matches.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-8 text-center">
                            <Swords className="h-12 w-12 text-[color:var(--text-muted)] mb-3" />
                            <p className="text-sm text-[color:var(--text-muted)]">
                                No matches for this round yet
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {matches.map((match) => (
                                <div
                                    key={match.id}
                                    className="flex items-center justify-between p-3 rounded-lg border border-[color:var(--border)] hover:border-[color:var(--border-hover)] transition-colors"
                                >
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-xs text-[color:var(--text-muted)]">
                                                Match {match.matchIndex + 1}
                                            </span>
                                            {getResultBadge(match.result)}
                                        </div>
                                        <div className="flex items-center gap-2 text-sm">
                                            <span className="font-mono font-medium">
                                                {formatAddress(match.playerA)}
                                            </span>
                                            <Swords className="h-3.5 w-3.5 text-[color:var(--text-muted)]" />
                                            <span className="font-mono font-medium">
                                                {formatAddress(match.playerB)}
                                            </span>
                                        </div>
                                    </div>
                                    {match.result === "pending" && match.gameId && (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => onMatchSelected(match.id)}
                                            className="shrink-0 ml-3"
                                        >
                                            Watch
                                        </Button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
