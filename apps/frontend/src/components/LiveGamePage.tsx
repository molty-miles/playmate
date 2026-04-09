"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { useAccount } from "wagmi";
import { Game, GameStatus, GameType } from "@playmate/shared-types";
import { useExistingSocket } from "../lib/useSocket";
import { Button } from "@/components/ui/button";
import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn, getTimeSince } from "@/lib/utils";
import { formatDateTime24h } from "@/lib/dateTime";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Users, Trophy, Clock, Coins, Loader2, Calendar, Gamepad2 } from "lucide-react";
import { ErrorBoundary } from "./ErrorBoundary";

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
    gameType?: string;
}

interface LiveGamePageProps {
    onGameJoined: (gameId: string) => void;
    onTournamentSelected?: (tournamentId: string) => void;
}

export function LiveGamePage({ onGameJoined, onTournamentSelected }: LiveGamePageProps) {
    const { address } = useAccount();
    const { socket, isConnected } = useExistingSocket();
    const socketRef = useRef(socket);
    const [games, setGames] = useState<Game[]>([]);
    const [tournaments, setTournaments] = useState<Tournament[]>([]);
    const [stats, setStats] = useState({
        pendingPvP: 0,
        openTournaments: 0,
        totalStaked: 0,
    });
    const [isLoadingGames, setIsLoadingGames] = useState(true);
    const [isLoadingTournaments, setIsLoadingTournaments] = useState(true);
    const gamesParentRef = useRef<HTMLDivElement>(null);

    const updateGames = useCallback((gamesList: Game[]) => {
        const pendingGames = gamesList.filter(
            (g) => g.status === GameStatus.WAITING &&
                g.matchmaking_type === "auto" &&
                !g.player2_id
        );
        setGames(pendingGames);

        const totalStaked = pendingGames.reduce(
            (sum, gameItem) => sum + Number(gameItem.stake),
            0
        );

        setStats(prev => ({
            ...prev,
            pendingPvP: pendingGames.length,
            totalStaked,
        }));
    }, []);

    useEffect(() => {
        let cancelled = false;
        let timeoutId: NodeJS.Timeout;

        const fetchGames = async () => {
            try {
                setIsLoadingGames(true);
                const controller = new AbortController();
                timeoutId = setTimeout(() => controller.abort(), 10000);

                const response = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/games/active`,
                    { signal: controller.signal }
                );

                clearTimeout(timeoutId);

                if (!response.ok) return;

                const data = await response.json();
                const payload = data?.data ?? data;
                const gamesList: Game[] = payload?.games ?? [];

                if (!cancelled) {
                    updateGames(gamesList);
                }
            } catch (error) {
                // ignore
            } finally {
                if (timeoutId) clearTimeout(timeoutId);
                if (!cancelled) setIsLoadingGames(false);
            }
        };

        fetchGames();
        return () => { cancelled = true; if (timeoutId) clearTimeout(timeoutId); };
    }, [updateGames]);

    useEffect(() => {
        let cancelled = false;
        let timeoutId: NodeJS.Timeout;

        const fetchTournaments = async () => {
            try {
                setIsLoadingTournaments(true);
                const controller = new AbortController();
                timeoutId = setTimeout(() => controller.abort(), 10000);

                const response = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/tournaments`,
                    { signal: controller.signal }
                );

                clearTimeout(timeoutId);

                if (!response.ok) return;

                const data = await response.json();
                const tournamentsList: Tournament[] = data?.data ?? data ?? [];
                const openTournaments = tournamentsList.filter(t => t.status === "registration");

                if (!cancelled) {
                    setTournaments(openTournaments);
                    setStats(prev => ({
                        ...prev,
                        openTournaments: openTournaments.length,
                    }));
                }
            } catch (error) {
                // ignore
            } finally {
                if (timeoutId) clearTimeout(timeoutId);
                if (!cancelled) setIsLoadingTournaments(false);
            }
        };

        fetchTournaments();
        return () => { cancelled = true; if (timeoutId) clearTimeout(timeoutId); };
    }, []);

    useEffect(() => {
        socketRef.current = socket;
        if (socketRef.current) socketRef.current.removeAllListeners("active_games_snapshot");
    }, [socket]);

    useEffect(() => {
        const currentSocket = socketRef.current;
        if (!currentSocket || !isConnected) return;

        const handleSnapshot = (payload: { games: Game[] }) => {
            try {
                updateGames(payload?.games ?? []);
                setIsLoadingGames(false);
            } catch (error) {
                console.error(error);
            }
        };

        currentSocket.on("active_games_snapshot", handleSnapshot);
        return () => { currentSocket.off("active_games_snapshot", handleSnapshot); };
    }, [isConnected, updateGames]);

    const formatDate = (dateString: string | null) => formatDateTime24h(dateString, "Immediate");
    const handleJoinGame = (gameId: string) => onGameJoined(gameId);
    const handleRegisterTournament = (tournamentId: string) => onTournamentSelected?.(tournamentId);

    const gamesVirtualizer = useVirtualizer({
        count: games.length,
        getScrollElement: () => gamesParentRef.current,
        estimateSize: () => 120,
        overscan: 5,
    });

    const virtualItems = gamesVirtualizer.getVirtualItems();

    const refreshData = useCallback(async () => {
        setIsLoadingGames(true);
        setIsLoadingTournaments(true);
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000);
            const [gamesRes, tournamentsRes] = await Promise.all([
                fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/games/active`, { signal: controller.signal }),
                fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/tournaments`, { signal: controller.signal })
            ]);
            clearTimeout(timeoutId);

            if (gamesRes.ok) {
                const data = await gamesRes.json();
                const payload = data?.data ?? data;
                updateGames(payload?.games ?? []);
            }
            if (tournamentsRes.ok) {
                const data = await tournamentsRes.json();
                const tournamentsList: Tournament[] = data?.data ?? data ?? [];
                const openTournaments = tournamentsList.filter(t => t.status === "registration");
                setTournaments(openTournaments);
                setStats(prev => ({ ...prev, openTournaments: openTournaments.length }));
            }
        } finally {
            setIsLoadingGames(false);
            setIsLoadingTournaments(false);
        }
    }, [updateGames]);

    const renderPvPMatchCard = (game: Game) => {
        const player1Short = game.player1_id ? `${game.player1_id.slice(0, 6)}...${game.player1_id.slice(-4)}` : "Unknown";
        const isCheckers = game.game_type === GameType.CHECKERS;

        return (
            <div key={game.id} className="border-2 border-neo-black bg-neo-white p-4 mb-3 transition-all hover:bg-neo-platinum hover:shadow-neo-sm">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between font-mono">
                    <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center md:gap-6">
                        <div className="flex items-center gap-3">
                            <div className={cn("flex h-10 w-10 items-center justify-center border-2 border-neo-black", isCheckers ? "bg-amber-200" : "bg-blue-200")}>
                                <span className="text-lg">{isCheckers ? "⚫" : "♟️"}</span>
                            </div>
                            <div>
                                <p className="text-sm font-bold uppercase text-neo-black">{isCheckers ? "Checkers" : "Chess"}</p>
                                {isCheckers && game.rule_type && <p className="text-xs text-gray-600 uppercase">{game.rule_type}</p>}
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="h-8 w-8 border-2 border-neo-black bg-neo-black text-neo-white flex items-center justify-center text-xs font-bold">H</div>
                            <div>
                                <span className="text-sm font-bold text-neo-black uppercase">{player1Short}</span>
                                <p className="text-xs text-neo-black/50 uppercase">Host</p>
                            </div>
                        </div>
                    </div>
                    <div className="flex w-full flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4 md:w-auto">
                        <div className="text-left sm:text-right">
                            <p className="text-lg font-bold text-neo-black sm:text-xl">${(Number(game.stake) / 1_000_000).toFixed(2)}</p>
                            <p className="text-xs uppercase tracking-wide text-neo-black/50">USDC Stake</p>
                        </div>
                        <BrutalistButton className="w-full px-5 sm:w-auto h-10 text-xs" onClick={() => handleJoinGame(game.id)}>JOIN MATCH</BrutalistButton>
                        <span className="text-xs text-neo-black/50 uppercase sm:w-20 sm:text-right">{getTimeSince(game.created_at)}</span>
                    </div>
                </div>
            </div>
        );
    };

    const renderTournamentCard = (tournament: Tournament) => {
        const spotsLeft = tournament.maxPlayers - tournament.playerCount;
        const isFull = spotsLeft <= 0;

        return (
            <div key={tournament.id} className="border-2 border-neo-black bg-neo-white p-4 font-mono transition-all hover:bg-neo-platinum hover:shadow-neo-sm">
                <div className="flex flex-col gap-4">
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center border-2 border-neo-black bg-yellow-200">
                                <Trophy className="h-6 w-6 text-neo-black" />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold uppercase text-neo-black">{tournament.name}</h3>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="text-xs border border-neo-black px-1 uppercase bg-neo-white">{tournament.gameType || "Checkers"}</span>
                                    <span className={cn("text-xs border border-neo-black px-1 uppercase font-bold", isFull ? "bg-red-200 text-red-900" : "bg-green-200 text-green-900")}>
                                        {isFull ? "FULL" : `${spotsLeft} SPOTS LEFT`}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="border border-neo-black p-2 bg-gray-50">
                            <div className="flex items-center gap-2 text-neo-black/50 mb-1"><Users className="h-3 w-3" /><span className="text-[10px] uppercase">Players</span></div>
                            <p className="text-sm font-bold text-neo-black">{tournament.playerCount}/{tournament.maxPlayers}</p>
                        </div>
                        <div className="border border-neo-black p-2 bg-gray-50">
                            <div className="flex items-center gap-2 text-neo-black/50 mb-1"><Coins className="h-3 w-3" /><span className="text-[10px] uppercase">Entry</span></div>
                            <p className="text-sm font-bold text-neo-black">{Number(tournament.entryFee) > 0 ? `$${tournament.entryFee}` : "FREE"}</p>
                        </div>
                        <div className="border border-neo-black p-2 bg-gray-50">
                            <div className="flex items-center gap-2 text-neo-black/50 mb-1"><Trophy className="h-3 w-3" /><span className="text-[10px] uppercase">Prize</span></div>
                            <p className="text-sm font-bold text-neo-black">${tournament.prizePool}</p>
                        </div>
                        <div className="border border-neo-black p-2 bg-gray-50">
                            <div className="flex items-center gap-2 text-neo-black/50 mb-1"><Calendar className="h-3 w-3" /><span className="text-[10px] uppercase">Starts</span></div>
                            <p className="text-sm font-bold text-neo-black">{formatDate(tournament.startTime)}</p>
                        </div>
                    </div>
                    <BrutalistButton className="w-full" disabled={isFull} onClick={() => handleRegisterTournament(tournament.id)}>
                        {isFull ? "TOURNAMENT FULL" : "REGISTER NOW"}
                    </BrutalistButton>
                </div>
            </div>
        );
    };

    const isLoading = isLoadingGames || isLoadingTournaments;

    return (
        <ErrorBoundary>
            <div className="mx-auto w-full max-w-7xl space-y-6 px-2 font-mono">
                <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible">
                    <div className="border-2 border-neo-black bg-neo-white p-4 shadow-neo-sm flex-shrink-0 min-w-[180px] lg:min-w-0">
                        <div className="flex items-center justify-between">
                            <div className="space-y-1"><p className="text-xs font-bold uppercase tracking-wide text-neo-black/50">PvP Matches</p><p className="text-2xl font-bold text-neo-black">{stats.pendingPvP}</p></div>
                            <div className="flex h-10 w-10 items-center justify-center border-2 border-neo-black bg-blue-200 text-neo-black"><Gamepad2 className="h-5 w-5" /></div>
                        </div>
                        <div className="mt-3 flex items-center gap-2 text-xs text-neo-black/50 uppercase"><span className="h-2 w-2 bg-blue-500 border border-black" />Awaiting opponents</div>
                    </div>
                    <div className="border-2 border-neo-black bg-neo-white p-4 shadow-neo-sm flex-shrink-0 min-w-[180px] lg:min-w-0">
                        <div className="flex items-center justify-between">
                            <div className="space-y-1"><p className="text-xs font-bold uppercase tracking-wide text-neo-black/50">Open Tournaments</p><p className="text-2xl font-bold text-neo-black">{stats.openTournaments}</p></div>
                            <div className="flex h-10 w-10 items-center justify-center border-2 border-neo-black bg-amber-200 text-neo-black"><Trophy className="h-5 w-5" /></div>
                        </div>
                        <div className="mt-3 flex items-center gap-2 text-xs text-neo-black/50 uppercase"><span className="h-2 w-2 bg-amber-500 border border-black" />Registration open</div>
                    </div>
                    <div className="border-2 border-neo-black bg-neo-white p-4 shadow-neo-sm flex-shrink-0 min-w-[180px] lg:min-w-0">
                        <div className="flex items-center justify-between">
                            <div className="space-y-1"><p className="text-xs font-bold uppercase tracking-wide text-neo-black/50">Total Staked</p><p className="text-2xl font-bold text-neo-black">${(stats.totalStaked / 1_000_000).toFixed(0)}</p></div>
                            <div className="flex h-10 w-10 items-center justify-center border-2 border-neo-black bg-green-200 text-neo-black"><Coins className="h-5 w-5" /></div>
                        </div>
                        <div className="mt-3 text-xs uppercase tracking-wide text-neo-black/50">USDC in PvP matches</div>
                    </div>
                </div>

                <Tabs defaultValue="pvp" className="w-full">
                    <TabsList className="grid w-full grid-cols-2 bg-neo-white border-2 border-neo-black p-0 h-12">
                        <TabsTrigger value="pvp" className="gap-2 text-xs font-bold uppercase h-full data-[state=active]:bg-neo-black data-[state=active]:text-neo-white rounded-none border-r-2 border-neo-black"><Gamepad2 className="h-4 w-4" />PvP Matches</TabsTrigger>
                        <TabsTrigger value="tournaments" className="gap-2 text-xs font-bold uppercase h-full data-[state=active]:bg-neo-black data-[state=active]:text-neo-white rounded-none"><Trophy className="h-4 w-4" />Tournaments</TabsTrigger>
                    </TabsList>

                    <TabsContent value="pvp" className="mt-6 space-y-3">
                        <div className="flex items-center justify-between px-2">
                            <p className="text-xs uppercase font-bold text-neo-black/50">{games.length > 0 ? `${games.length} MATCH${games.length > 1 ? 'ES' : ''} WAITING` : "NO PENDING MATCHES"}</p>
                            <div className="flex items-center gap-3">
                                <Button variant="ghost" size="sm" className="h-7 px-2 text-xs font-mono uppercase hover:bg-neo-platinum" onClick={refreshData} disabled={isLoading}><svg className={cn("h-3 w-3 mr-1", isLoading && "animate-spin")} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>REFRESH</Button>
                                <div className="flex items-center gap-2 text-xs text-neo-black/50 uppercase font-bold"><span className={cn("h-2 w-2 border border-black", isConnected ? "bg-green-500 animate-pulse" : "bg-yellow-500")} />{isConnected ? "LIVE" : "SYNCING"}</div>
                            </div>
                        </div>
                        {isLoadingGames ? (
                            <div className="flex items-center justify-center py-12 border-2 border-dashed border-neo-black bg-neo-white"><Loader2 className="h-8 w-8 animate-spin text-neo-black" /></div>
                        ) : games.length > 0 ? (
                            <div className="space-y-3">
                                <div className="bg-blue-100 border-2 border-neo-black p-3 text-xs font-bold text-blue-900 uppercase">🎮 JOIN A MATCH: Find an opponent instantly.</div>
                                <div ref={gamesParentRef} className="max-h-[600px] overflow-auto" style={{ contain: 'strict' }}>
                                    <div style={{ height: `${gamesVirtualizer.getTotalSize()}px`, width: '100%', position: 'relative' }}>
                                        {virtualItems.map((virtualItem) => (
                                            <div key={virtualItem.key} style={{ position: 'absolute', top: 0, left: 0, width: '100%', transform: `translateY(${virtualItem.start}px)` }}>
                                                <div className="pb-3">{games[virtualItem.index] ? renderPvPMatchCard(games[virtualItem.index]) : <div className="text-center p-4 font-bold uppercase">LOADING...</div>}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="border-2 border-dashed border-neo-black bg-neo-white p-8 text-center sm:p-10">
                                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center border-2 border-neo-black bg-neo-platinum text-neo-black/40"><Gamepad2 className="h-8 w-8" /></div>
                                <p className="mb-1 text-lg font-bold uppercase text-neo-black">NO PENDING MATCHES</p>
                                <p className="text-sm font-mono text-neo-black/50 uppercase">CREATE A NEW MATCH OR CHECK BACK SOON!</p>
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="tournaments" className="mt-6 space-y-3">
                        <div className="flex items-center justify-between px-2">
                            <p className="text-xs uppercase font-bold text-neo-black/50">{tournaments.length > 0 ? `${tournaments.length} TOURNAMENT${tournaments.length > 1 ? 'S' : ''} OPEN` : "NO OPEN TOURNAMENTS"}</p>
                            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs font-mono uppercase hover:bg-neo-platinum" onClick={refreshData} disabled={isLoading}><svg className={cn("h-3 w-3 mr-1", isLoading && "animate-spin")} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>Refresh</Button>
                        </div>
                        {isLoadingTournaments ? (
                            <div className="flex items-center justify-center py-12 border-2 border-dashed border-neo-black bg-neo-white"><Loader2 className="h-8 w-8 animate-spin text-neo-black" /></div>
                        ) : tournaments.length > 0 ? (
                            <div className="space-y-4">{tournaments.map(renderTournamentCard)}</div>
                        ) : (
                            <div className="border-2 border-dashed border-neo-black bg-neo-white p-8 text-center sm:p-10">
                                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center border-2 border-neo-black bg-neo-platinum text-neo-black/40"><Trophy className="h-8 w-8" /></div>
                                <p className="mb-1 text-lg font-bold uppercase text-neo-black">NO TOURNAMENTS OPEN</p>
                                <p className="text-sm font-mono text-neo-black/50 uppercase">CREATE A TOURNAMENT OR CHECK BACK LATER!</p>
                            </div>
                        )}
                    </TabsContent>
                </Tabs>
            </div>
        </ErrorBoundary>
    );
}