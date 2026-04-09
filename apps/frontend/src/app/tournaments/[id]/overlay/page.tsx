"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

interface StreamData {
    tournamentName: string;
    round: number;
    matches: any[];
    leaderboard: any[];
}

export default function TournamentOverlay() {
    const params = useParams();
    const [data, setData] = useState<StreamData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
                const res = await fetch(`${apiUrl}/api/tournaments/${params.id}/stream`);
                const json = await res.json();
                if (json.success) {
                    setData(json.data);
                }
            } catch (error) {
                console.error("Error fetching stream data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
        const interval = setInterval(fetchData, 5000); // Update every 5s

        return () => clearInterval(interval);
    }, [params.id]);

    if (loading) return <div className="text-white">Loading...</div>;
    if (!data) return <div className="text-white">Tournament not found</div>;

    return (
        <div className="min-h-screen bg-transparent p-8 font-sans">
            <div className="grid grid-cols-12 gap-8">

                {/* Left Column: Current Matches */}
                <div className="col-span-8 space-y-6">
                    <div className="flex items-center justify-between bg-black/80 p-6 rounded-xl border border-white/10 backdrop-blur-md">
                        <div>
                            <h1 className="text-4xl font-bold text-white tracking-tight">{data.tournamentName}</h1>
                            <p className="text-xl text-blue-400 mt-2 font-medium">Round {data.round} • Live Updates</p>
                        </div>
                        <Badge variant="outline" className="text-lg px-4 py-2 border-green-500 text-green-400 bg-green-500/10 animate-pulse">
                            LIVE
                        </Badge>
                    </div>

                    <div className="space-y-4">
                        <h2 className="text-2xl font-bold text-white/90 uppercase tracking-wider flex items-center gap-3"><span className="h-5 w-5 bg-blue-500 inline-block flex-shrink-0" />Current Matches</h2>
                        {data.matches.map((match: any) => (
                            <Card key={match.id} className="bg-black/80 border-white/10 backdrop-blur-md overflow-hidden">
                                <CardContent className="p-0">
                                    <div className="grid grid-cols-7 items-center h-24">

                                        {/* Player A */}
                                        <div className="col-span-3 flex items-center justify-end gap-4 pr-6 bg-gradient-to-r from-transparent to-red-900/20 h-full">
                                            <div className="text-right">
                                                <p className="text-xl font-bold text-white">{match.playerA?.user?.username || "Unknown"}</p>
                                                <p className="text-sm text-gray-400 font-mono truncate max-w-[150px]">{match.playerA?.wallet_address}</p>
                                            </div>
                                            <Avatar className="h-16 w-16 border-2 border-red-500 ring-4 ring-red-500/20">
                                                <AvatarImage src={match.playerA?.user?.pfp_url} />
                                                <AvatarFallback className="bg-red-900 text-red-200 text-xl">
                                                    {match.playerA?.user?.username?.[0]?.toUpperCase()}
                                                </AvatarFallback>
                                            </Avatar>
                                        </div>

                                        {/* VS */}
                                        <div className="col-span-1 flex flex-col items-center justify-center h-full border-x border-white/5 bg-white/5">
                                            <span className="text-2xl font-black text-white/50 italic">VS</span>
                                            <Badge variant="secondary" className="mt-1 text-xs bg-white/10 text-white hover:bg-white/20">
                                                Table {match.match_index + 1}
                                            </Badge>
                                        </div>

                                        {/* Player B */}
                                        <div className="col-span-3 flex items-center justify-start gap-4 pl-6 bg-gradient-to-l from-transparent to-blue-900/20 h-full">
                                            <Avatar className="h-16 w-16 border-2 border-blue-500 ring-4 ring-blue-500/20">
                                                <AvatarImage src={match.playerB?.user?.pfp_url} />
                                                <AvatarFallback className="bg-blue-900 text-blue-200 text-xl">
                                                    {match.playerB?.user?.username?.[0]?.toUpperCase()}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="text-left">
                                                <p className="text-xl font-bold text-white">{match.playerB?.user?.username || "Unknown"}</p>
                                                <p className="text-sm text-gray-400 font-mono truncate max-w-[150px]">{match.playerB?.wallet_address}</p>
                                            </div>
                                        </div>

                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                        {data.matches.length === 0 && (
                            <div className="p-8 text-center text-gray-400 bg-black/60 rounded-xl border border-white/5">
                                No active matches in this round.
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Column: Leaderboard */}
                <div className="col-span-4 space-y-6">
                    <Card className="bg-black/80 border-white/10 backdrop-blur-md h-full">
                        <CardHeader className="border-b border-white/10 bg-white/5">
                            <CardTitle className="text-2xl font-bold text-white uppercase tracking-wider flex items-center gap-2">
                                <span>🏆</span> Leaderboard
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="divide-y divide-white/5">
                                {data.leaderboard.map((player: any, index: number) => (
                                    <div key={player.id} className="flex items-center p-4 hover:bg-white/5 transition-colors">
                                        <div className={`
                      flex items-center justify-center w-8 h-8 rounded-full mr-4 font-bold text-lg
                      ${index === 0 ? 'bg-yellow-500 text-black shadow-[0_0_15px_rgba(234,179,8,0.5)]' :
                                                index === 1 ? 'bg-gray-300 text-black' :
                                                    index === 2 ? 'bg-amber-700 text-white' :
                                                        'text-gray-500 bg-white/5'}
                    `}>
                                            {index + 1}
                                        </div>
                                        <Avatar className="h-10 w-10 mr-3 border border-white/10">
                                            <AvatarImage src={player.user?.pfp_url} />
                                            <AvatarFallback className="bg-gray-800 text-gray-400">
                                                {player.user?.username?.[0]?.toUpperCase()}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-white font-bold truncate">{player.user?.username || "Unknown"}</p>
                                            <p className="text-xs text-gray-400 font-mono truncate">{player.wallet_address.slice(0, 6)}...{player.wallet_address.slice(-4)}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-xl font-bold text-blue-400">{player.score}</p>
                                            <p className="text-xs text-gray-500">PTS</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </div>

            </div>
        </div>
    );
}
