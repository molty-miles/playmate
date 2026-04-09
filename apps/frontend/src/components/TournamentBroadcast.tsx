"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Trophy, Clock, Users, Swords } from "lucide-react";
import { cn } from "@/lib/utils";
import { TournamentMoveTimer } from "./TournamentMoveTimer";
import { StandingsTable } from "./StandingsTable";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface TournamentBroadcastProps {
    tournamentId: string;
    matchId?: string;
}

interface MatchData {
    id: string;
    playerA: string;
    playerB: string;
    currentTurn: "red" | "black";
    status: "pending" | "in_progress" | "completed";
}

export function TournamentBroadcast({ tournamentId, matchId }: TournamentBroadcastProps) {
    const [matchData, setMatchData] = useState<MatchData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Fetch match data for broadcast
        const fetchMatchData = async () => {
            try {
                setLoading(true);
                if (!matchId) return;

                const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
                const response = await fetch(`${apiUrl}/api/tournaments/matches/${matchId}`);

                if (response.ok) {
                    const data = await response.json();
                    setMatchData(data.data);
                }
            } catch (err) {
                console.error("Failed to fetch match data:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchMatchData();
    }, [matchId]);

    const formatAddress = (address: string) => {
        return `${address.slice(0, 6)}...${address.slice(-4)}`;
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex flex-col">
            {/* Header */}
            <header className="relative z-10 h-20 bg-black/50 backdrop-blur-md border-b border-white/10 flex items-center px-12">
                <div className="flex items-center gap-4">
                    <Trophy className="h-8 w-8 text-yellow-500" />
                    <div>
                        <h1 className="text-2xl font-bold text-white">Tournament Broadcast</h1>
                        <p className="text-sm text-slate-400">Live Chess Tournament</p>
                    </div>
                </div>

                {matchData && (
                    <div className="ml-auto flex items-center gap-8">
                        {/* Player A */}
                        <div className="flex items-center gap-3">
                            <Avatar className="h-12 w-12 border-2 border-white/20">
                                <AvatarFallback className="bg-blue-500 text-white">
                                    {matchData.playerA.slice(2, 4).toUpperCase()}
                                </AvatarFallback>
                            </Avatar>
                            <div>
                                <p className="text-white font-semibold">{formatAddress(matchData.playerA)}</p>
                                <Badge variant="outline" className="bg-white/10 text-white border-white/30">White</Badge>
                            </div>
                        </div>

                        <Swords className="h-6 w-6 text-yellow-500" />

                        {/* Player B */}
                        <div className="flex items-center gap-3">
                            <div className="text-right">
                                <p className="text-white font-semibold">{formatAddress(matchData.playerB)}</p>
                                <Badge variant="outline" className="bg-slate-700/50 text-white border-white/30">Black</Badge>
                            </div>
                            <Avatar className="h-12 w-12 border-2 border-white/20">
                                <AvatarFallback className="bg-slate-700 text-white">
                                    {matchData.playerB.slice(2, 4).toUpperCase()}
                                </AvatarFallback>
                            </Avatar>
                        </div>
                    </div>
                )}
            </header>

            {/* Main Content */}
            <main className="flex-1 flex items-center justify-center p-8">
                <div className="relative w-full max-w-[1400px] flex items-stretch gap-8">
                    {/* Standings Panel */}
                    <div className="w-80 bg-slate-900/60 border border-white/10 rounded-xl backdrop-blur-sm p-4 max-h-[700px] overflow-y-auto hidden lg:block">
                        <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                            <Users className="h-5 w-5 text-yellow-500" />
                            Standings
                        </h2>
                        <StandingsTable tournamentId={tournamentId} />
                    </div>

                    {/* Chess Board Area */}
                    <div className="flex-1 relative">
                        <div className="aspect-square h-full max-h-[700px] bg-slate-800/50 rounded-lg border-2 border-white/10 shadow-2xl relative flex items-center justify-center">
                            {loading ? (
                                <div className="text-slate-500 animate-pulse">
                                    Loading match data...
                                </div>
                            ) : matchData ? (
                                <div className="text-slate-500 animate-pulse">
                                    Live chess board will appear here
                                    {/* TODO: Integrate ChessBoard component in read-only mode */}
                                </div>
                            ) : (
                                <div className="text-slate-500">
                                    Waiting for match to start...
                                </div>
                            )}

                            {/* Overlay for Check status */}
                            <div className="absolute top-4 right-4">
                                <Badge variant="destructive" className="text-lg px-4 py-1 animate-pulse hidden">CHECK</Badge>
                            </div>
                        </div>

                        {/* Move History Sidebar */}
                        <div className="absolute right-0 top-0 bottom-0 w-64 bg-slate-900/60 border-l border-white/10 backdrop-blur-sm p-4 overflow-y-auto hidden xl:block">
                            <h3 className="text-sm font-bold text-slate-400 uppercase mb-4">Move History</h3>
                            <div className="space-y-1 font-mono text-sm">
                                <div className="flex justify-between text-slate-300">
                                    <span className="text-slate-500">1.</span>
                                    <span>e4</span>
                                    <span>e5</span>
                                </div>
                                <div className="flex justify-between text-slate-300">
                                    <span className="text-slate-500">2.</span>
                                    <span>Nf3</span>
                                    <span>Nc6</span>
                                </div>
                                <div className="flex justify-between text-slate-300">
                                    <span className="text-slate-500">3.</span>
                                    <span>Bb5</span>
                                    <span>a6</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {/* Footer / Ticker */}
            <footer className="relative z-10 h-16 bg-[var(--warning)] text-neo-black flex items-center px-12 overflow-hidden">
                <div className="font-bold uppercase tracking-wider mr-8 whitespace-nowrap">Latest Results:</div>
                <div className="flex-1 overflow-hidden relative">
                    <div className="animate-marquee whitespace-nowrap flex gap-12 font-medium">
                        <span>PlayerA vs PlayerB (1-0)</span>
                        <span>GrandMasterX vs NewbieY (0.5-0.5)</span>
                        <span>CryptoKing vs BlockchainQueen (0-1)</span>
                        {/* Duplicate for seamless loop */}
                        <span>PlayerA vs PlayerB (1-0)</span>
                        <span>GrandMasterX vs NewbieY (0.5-0.5)</span>
                    </div>
                </div>
            </footer>
        </div>
    );
}
