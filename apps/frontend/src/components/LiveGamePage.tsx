"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { useAccount } from "wagmi";
import { Game, GameStatus, GameType } from "@playmate/shared-types";
import { useExistingSocket } from "../lib/useSocket";
import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn, getTimeSince } from "@/lib/utils";
import { formatDateTime24h } from "@/lib/dateTime";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Users, Trophy, Clock, Coins, Loader2, Calendar, Gamepad2, RefreshCw } from "lucide-react";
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
                            <div className={cn(
                                "flex h-10 w-10 items-center justify-center border-2 border-neo-black",
                                isCheckers ? "bg-[var(--warning)]/20" : "bg-[var(--info)]/20"
                            )}>
                                <span className="text-lg">{isCheckers ? "⚫" : "♟️"}</span>
                            </div>
                            <div>
                                <p className="text-sm font-bold uppercase text-neo-black">{isCheckers ? "Checkers" : "Chess"}</p>
                                {isCheckers && game.rule_type && (
                                    <p className="text-xs text-neo-black/60 uppercase">{game.rule_type}</p>
                                )}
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
                            <p className="text-lg font-bold font-mono tabular-nums text-neo-black sm:text-xl">
                                ${(Number(game.stake) / 1_000_000).toFixed(2)}
                            </p>
                            <p className="text-xs uppercase tracking-wide text-neo-black/50">USDC Stake</p>
                        </div>
                        <BrutalistButton
                            className="w-full px-5 sm:w-auto h-10 text-xs bg-[var(--brown-primary)] text-white border-neo-black hover:bg-[var(--brown-hover)]"
                            onClick={() => handleJoinGame(game.id)}
                        >
                            JOIN MATCH
                        </BrutalistButton>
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
            <div key={tournament.id} className="border-2 border-neo-black bg-neo-white p-5 font-mono transition-all hover:shadow-neo-sm">
                {/* Tournament header */}
                <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center border-2 border-neo-black bg-[var(--brown-primary)]">
                            <Trophy className="h-6 w-6 text-white" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold uppercase text-neo-black leading-tight">{tournament.name}</h3>
                            <div className="flex items-center gap-2 mt-1.5">
                                <span className="text-xs border-2 border-neo-black px-2 py-0.5 uppercase font-bold bg-neo-platinum text-neo-black">
                                    {tournament.gameType || "Checkers"}
                                </span>
                                <span className={cn(
                                    "text-xs border-2 border-neo-black px-2 py-0.5 uppercase font-bold",
                                    isFull
                                        ? "bg-[var(--error)] text-white"
                                        : "bg-[var(--success)] text-white"
                                )}>
                                    {isFull ? "FULL" : `${spotsLeft} LEFT`}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Stats grid — dark-mode safe */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                    <div className="border-2 border-neo-black bg-neo-platinum p-3">
                        <div className="flex items-center gap-1.5 text-neo-black/60 mb-1.5">
                            <Users className="h-3 w-3 flex-shrink-0" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">Players</span>
                        </div>
                        <p className="text-base font-bold font-mono tabular-nums text-neo-black leading-none">
                            {tournament.playerCount}<span className="text-neo-black/40">/{tournament.maxPlayers}</span>
                        </p>
                    </div>
                    <div className="border-2 border-neo-black bg-neo-platinum p-3">
                        <div className="flex items-center gap-1.5 text-neo-black/60 mb-1.5">
                            <Coins className="h-3 w-3 flex-shrink-0" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">Entry</span>
                        </div>
                        <p className="text-base font-bold font-mono tabular-nums text-neo-black leading-none">
                            {Number(tournament.entryFee) > 0 ? `$${tournament.entryFee}` : "FREE"}
                        </p>
                    </div>
                    <div className="border-2 border-neo-black bg-neo-platinum p-3">
                        <div className="flex items-center gap-1.5 text-neo-black/60 mb-1.5">
                            <Trophy className="h-3 w-3 flex-shrink-0" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">Prize</span>
                        </div>
                        <p className="text-base font-bold font-mono tabular-nums text-neo-black leading-none">
                            ${tournament.prizePool}
                        </p>
                    </div>
                    <div className="border-2 border-neo-black bg-neo-platinum p-3">
                        <div className="flex items-center gap-1.5 text-neo-black/60 mb-1.5">
                            <Calendar className="h-3 w-3 flex-shrink-0" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">Starts</span>
                        </div>
                        <p className="text-sm font-bold text-neo-black leading-tight">
                            {formatDate(tournament.startTime)}
                        </p>
                    </div>
                </div>

                <BrutalistButton
                    className="w-full h-12 text-sm"
                    disabled={isFull}
                    onClick={() => handleRegisterTournament(tournament.id)}
                >
                    {isFull ? "TOURNAMENT FULL" : "REGISTER NOW"}
                </BrutalistButton>
            </div>
        );
    };

    const isLoading = isLoadingGames || isLoadingTournaments;

    return (
        <ErrorBoundary>
            <div className="mx-auto w-full max-w-7xl space-y-4 px-2 font-mono">

                {/* Stat strip — 3 cards, horizontal scroll on mobile */}
                <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible">

                    {/* PvP Matches */}
                    <div className="border-2 border-neo-black bg-neo-white p-4 shadow-neo-sm flex-shrink-0 min-w-[160px] lg:min-w-0">
                        <div className="flex items-center justify-between mb-3">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-neo-black/50">PvP Matches</p>
                            <div className="flex h-8 w-8 items-center justify-center border-2 border-neo-black bg-[var(--info)]/20">
                                <Gamepad2 className="h-4 w-4 text-neo-black" />
                            </div>
                        </div>
                        <p className="text-3xl font-black font-mono tabular-nums text-neo-black leading-none mb-2">
                            {stats.pendingPvP}
                        </p>
                        <div className="flex items-center gap-1.5 text-[10px] text-neo-black/50 uppercase font-bold">
                            <span className="h-2 w-2 bg-[var(--info)] border border-neo-black flex-shrink-0" />
                            Awaiting opponents
                        </div>
                    </div>

                    {/* Open Tournaments */}
                    <div className="border-2 border-neo-black bg-neo-white p-4 shadow-neo-sm flex-shrink-0 min-w-[160px] lg:min-w-0">
                        <div className="flex items-center justify-between mb-3">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-neo-black/50">Tournaments</p>
                            <div className="flex h-8 w-8 items-center justify-center border-2 border-neo-black bg-[var(--brown-primary)]">
                                <Trophy className="h-4 w-4 text-white" />
                            </div>
                        </div>
                        <p className="text-3xl font-black font-mono tabular-nums text-neo-black leading-none mb-2">
                            {stats.openTournaments}
                        </p>
                        <div className="flex items-center gap-1.5 text-[10px] text-neo-black/50 uppercase font-bold">
                            <span className="h-2 w-2 bg-[var(--warning)] border border-neo-black flex-shrink-0" />
                            Registration open
                        </div>
                    </div>

                    {/* Total Staked */}
                    <div className="border-2 border-neo-black bg-neo-white p-4 shadow-neo-sm flex-shrink-0 min-w-[160px] lg:min-w-0">
                        <div className="flex items-center justify-between mb-3">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-neo-black/50">Total Staked</p>
                            <div className="flex h-8 w-8 items-center justify-center border-2 border-neo-black bg-[var(--success)]/20">
                                <Coins className="h-4 w-4 text-neo-black" />
                            </div>
                        </div>
                        <p className="text-3xl font-black font-mono tabular-nums text-neo-black leading-none mb-2">
                            ${(stats.totalStaked / 1_000_000).toFixed(0)}
                        </p>
                        <div className="text-[10px] uppercase tracking-wider text-neo-black/50 font-bold">
                            USDC in PvP matches
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <Tabs defaultValue="pvp" className="w-full">
                    <TabsList className="grid w-full grid-cols-2 bg-neo-white border-2 border-neo-black p-0 h-12">
                        <TabsTrigger value="pvp" className="gap-2 text-xs font-bold uppercase h-full data-[state=active]:bg-neo-black data-[state=active]:text-neo-white rounded-none border-r-2 border-neo-black">
                            <Gamepad2 className="h-4 w-4" />
                            PvP Matches
                        </TabsTrigger>
                        <TabsTrigger value="tournaments" className="gap-2 text-xs font-bold uppercase h-full data-[state=active]:bg-neo-black data-[state=active]:text-neo-white rounded-none">
                            <Trophy className="h-4 w-4" />
                            Tournaments
                        </TabsTrigger>
                    </TabsList>

                    {/* PvP tab */}
                    <TabsContent value="pvp" className="mt-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <p className="text-xs uppercase font-bold text-neo-black/50">
                                {games.length > 0 ? `${games.length} MATCH${games.length > 1 ? 'ES' : ''} WAITING` : "NO PENDING MATCHES"}
                            </p>
                            <div className="flex items-center gap-4">
                                <button
                                    onClick={refreshData}
                                    disabled={isLoading}
                                    className="flex items-center gap-1.5 text-xs font-bold uppercase text-neo-black/60 hover:text-neo-black transition-colors disabled:opacity-40"
                                >
                                    <RefreshCw className={cn("h-3 w-3", isLoading && "animate-spin")} />
                                    REFRESH
                                </button>
                                <div className="flex items-center gap-1.5 text-xs text-neo-black/50 uppercase font-bold">
                                    <span className={cn("h-2 w-2 border border-neo-black flex-shrink-0", isConnected ? "bg-[var(--success)] animate-pulse" : "bg-[var(--warning)]")} />
                                    {isConnected ? "LIVE" : "SYNCING"}
                                </div>
                            </div>
                        </div>

                        {isLoadingGames ? (
                            <div className="flex items-center justify-center py-12 border-2 border-dashed border-neo-black bg-neo-white">
                                <Loader2 className="h-8 w-8 animate-spin text-neo-black" />
                            </div>
                        ) : games.length > 0 ? (
                            <div className="space-y-3">
                                <div className="border-2 border-neo-black bg-neo-platinum px-4 py-2.5 flex items-center gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-neo-black/60">
                                        Join an existing match — your stake gets locked when you enter
                                    </span>
                                </div>
                                <div ref={gamesParentRef} className="max-h-[600px] overflow-auto" style={{ contain: 'strict' }}>
                                    <div style={{ height: `${gamesVirtualizer.getTotalSize()}px`, width: '100%', position: 'relative' }}>
                                        {virtualItems.map((virtualItem) => (
                                            <div key={virtualItem.key} style={{ position: 'absolute', top: 0, left: 0, width: '100%', transform: `translateY(${virtualItem.start}px)` }}>
                                                <div className="pb-3">
                                                    {games[virtualItem.index]
                                                        ? renderPvPMatchCard(games[virtualItem.index])
                                                        : <div className="text-center p-4 font-bold uppercase text-neo-black">LOADING...</div>
                                                    }
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="border-2 border-dashed border-neo-black bg-neo-white p-8 text-center sm:p-10">
                                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center border-2 border-neo-black bg-neo-platinum text-neo-black/40">
                                    <Gamepad2 className="h-8 w-8" />
                                </div>
                                <p className="mb-1 text-lg font-bold uppercase text-neo-black">No Pending Matches</p>
                                <p className="font-sans text-sm text-neo-black/50">Create a new match or check back soon.</p>
                            </div>
                        )}
                    </TabsContent>

                    {/* Tournaments tab */}
                    <TabsContent value="tournaments" className="mt-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <p className="text-xs uppercase font-bold text-neo-black/50">
                                {tournaments.length > 0 ? `${tournaments.length} TOURNAMENT${tournaments.length > 1 ? 'S' : ''} OPEN` : "NO OPEN TOURNAMENTS"}
                            </p>
                            <button
                                onClick={refreshData}
                                disabled={isLoading}
                                className="flex items-center gap-1.5 text-xs font-bold uppercase text-neo-black/60 hover:text-neo-black transition-colors disabled:opacity-40"
                            >
                                <RefreshCw className={cn("h-3 w-3", isLoading && "animate-spin")} />
                                REFRESH
                            </button>
                        </div>

                        {isLoadingTournaments ? (
                            <div className="flex items-center justify-center py-12 border-2 border-dashed border-neo-black bg-neo-white">
                                <Loader2 className="h-8 w-8 animate-spin text-neo-black" />
                            </div>
                        ) : tournaments.length > 0 ? (
                            <div className="space-y-4">{tournaments.map(renderTournamentCard)}</div>
                        ) : (
                            <div className="border-2 border-dashed border-neo-black bg-neo-white p-8 text-center sm:p-10">
                                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center border-2 border-neo-black bg-neo-platinum text-neo-black/40">
                                    <Trophy className="h-8 w-8" />
                                </div>
                                <p className="mb-1 text-lg font-bold uppercase text-neo-black">No Open Tournaments</p>
                                <p className="font-sans text-sm text-neo-black/50">Create a tournament or check back later.</p>
                            </div>
                        )}
                    </TabsContent>
                </Tabs>
            </div>
        </ErrorBoundary>
    );
}
