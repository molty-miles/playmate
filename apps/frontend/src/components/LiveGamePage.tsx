"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { useAccount } from "wagmi";
import { Game, GameStatus, GameType } from "@onchain-checkers/shared-types";
import { useExistingSocket } from "../lib/useSocket";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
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
        // Filter to only show waiting games (matchmaking type auto, no player2)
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

    // Fetch pending games
    useEffect(() => {
        let cancelled = false;
        let timeoutId: NodeJS.Timeout;

        const fetchGames = async () => {
            try {
                setIsLoadingGames(true);

                // Add timeout to prevent hanging requests
                const controller = new AbortController();
                timeoutId = setTimeout(() => controller.abort(), 10000);

                const response = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/games/active`,
                    { signal: controller.signal }
                );

                clearTimeout(timeoutId);

                if (!response.ok) {
                    console.warn(`Failed to fetch games: ${response.status} ${response.statusText}`);
                    return;
                }

                const data = await response.json();
                const payload = data?.data ?? data;
                const gamesList: Game[] = payload?.games ?? [];

                if (!cancelled) {
                    updateGames(gamesList);
                }
            } catch (error) {
                // Only log non-abort errors to avoid noise
                if (error instanceof Error && error.name !== 'AbortError') {
                    console.error("Error fetching active games:", error);
                }
            } finally {
                if (timeoutId) clearTimeout(timeoutId);
                if (!cancelled) {
                    setIsLoadingGames(false);
                }
            }
        };

        fetchGames();

        return () => {
            cancelled = true;
            if (timeoutId) clearTimeout(timeoutId);
        };
    }, [updateGames]);

    // Fetch tournaments with registration status
    useEffect(() => {
        let cancelled = false;
        let timeoutId: NodeJS.Timeout;

        const fetchTournaments = async () => {
            try {
                setIsLoadingTournaments(true);

                // Add timeout to prevent hanging requests
                const controller = new AbortController();
                timeoutId = setTimeout(() => controller.abort(), 10000);

                const response = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/tournaments`,
                    { signal: controller.signal }
                );

                clearTimeout(timeoutId);

                if (!response.ok) {
                    console.warn(`Failed to fetch tournaments: ${response.status} ${response.statusText}`);
                    return;
                }

                const data = await response.json();
                const tournamentsList: Tournament[] = data?.data ?? data ?? [];

                // Filter to only show tournaments with open registration
                const openTournaments = tournamentsList.filter(
                    (t) => t.status === "registration"
                );

                if (!cancelled) {
                    setTournaments(openTournaments);
                    setStats(prev => ({
                        ...prev,
                        openTournaments: openTournaments.length,
                    }));
                }
            } catch (error) {
                // Only log non-abort errors to avoid noise
                if (error instanceof Error && error.name !== 'AbortError') {
                    console.error("Error fetching tournaments:", error);
                }
            } finally {
                if (timeoutId) clearTimeout(timeoutId);
                if (!cancelled) {
                    setIsLoadingTournaments(false);
                }
            }
        };

        fetchTournaments();

        return () => {
            cancelled = true;
            if (timeoutId) clearTimeout(timeoutId);
        };
    }, []);

    // Update socket ref when socket changes
    useEffect(() => {
        socketRef.current = socket;

        // Cleanup any existing listeners when socket changes
        if (socketRef.current) {
            // Force cleanup of potential duplicate listeners
            socketRef.current.removeAllListeners("active_games_snapshot");
        }
    }, [socket]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            // Cleanup socket listeners on unmount
            if (socketRef.current) {
                socketRef.current.removeAllListeners("active_games_snapshot");
            }
        };
    }, []);

    // Listen for real-time game updates
    useEffect(() => {
        const currentSocket = socketRef.current;
        if (!currentSocket || !isConnected) return;

        const handleSnapshot = (payload: { games: Game[] }) => {
            try {
                updateGames(payload?.games ?? []);
                setIsLoadingGames(false);
            } catch (error) {
                console.error("Error handling games snapshot:", error);
            }
        };

        // Add error handling around socket event registration
        try {
            currentSocket.on("active_games_snapshot", handleSnapshot);
        } catch (error) {
            console.error("Error registering socket event listener:", error);
        }

        return () => {
            try {
                currentSocket.off("active_games_snapshot", handleSnapshot);
            } catch (error) {
                console.error("Error cleaning up socket event listener:", error);
            }
        };
    }, [isConnected, updateGames]);

    const formatDate = (dateString: string | null) => formatDateTime24h(dateString, "Immediate");

    const handleJoinGame = (gameId: string) => {
        onGameJoined(gameId);
    };

    const handleRegisterTournament = (tournamentId: string) => {
        if (onTournamentSelected) {
            onTournamentSelected(tournamentId);
        }
    };

    // Virtual scrolling for game list - with error handling
    const gamesVirtualizer = useVirtualizer({
        count: games.length,
        getScrollElement: () => gamesParentRef.current,
        estimateSize: () => 120,
        overscan: 5,
    });

    // Memoize virtual items to prevent unnecessary re-renders
    const virtualItems = gamesVirtualizer.getVirtualItems();

    // Error boundary for virtual scrolling
    if (gamesVirtualizer.getTotalSize() === 0 && games.length > 0) {
        console.warn("Virtual scrolling calculation issue detected");
    }

    const refreshData = useCallback(async () => {
        setIsLoadingGames(true);
        setIsLoadingTournaments(true);

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000);

            const [gamesRes, tournamentsRes] = await Promise.all([
                fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/games/active`, {
                    signal: controller.signal
                }),
                fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/tournaments`, {
                    signal: controller.signal
                })
            ]);

            clearTimeout(timeoutId);

            if (gamesRes.ok) {
                const data = await gamesRes.json();
                const payload = data?.data ?? data;
                updateGames(payload?.games ?? []);
            } else {
                console.warn("Failed to refresh games data");
            }

            if (tournamentsRes.ok) {
                const data = await tournamentsRes.json();
                const tournamentsList: Tournament[] = data?.data ?? data ?? [];
                const openTournaments = tournamentsList.filter(t => t.status === "registration");
                setTournaments(openTournaments);
                setStats(prev => ({ ...prev, openTournaments: openTournaments.length }));
            } else {
                console.warn("Failed to refresh tournaments data");
            }
        } catch (error) {
            if (error instanceof Error && error.name !== 'AbortError') {
                console.error("Error refreshing data:", error);
            }
        } finally {
            setIsLoadingGames(false);
            setIsLoadingTournaments(false);
        }
    }, [updateGames]);

    const renderPvPMatchCard = (game: Game) => {
        const player1Short = game.player1_id
            ? `${game.player1_id.slice(0, 6)}...${game.player1_id.slice(-4)}`
            : "Unknown";
        const isCheckers = game.game_type === GameType.CHECKERS;

        return (
            <Card key={game.id} className="p-4 sm:p-5 transition-all hover:border-[color:var(--text-accent)]/30 hover:shadow-lg">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center md:gap-6">
                        {/* Game Type Badge */}
                        <div className="flex items-center gap-3">
                            <div className={cn(
                                "flex h-10 w-10 items-center justify-center rounded-xl",
                                isCheckers ? "bg-amber-500/20" : "bg-sky-500/20"
                            )}>
                                <span className="text-lg">{isCheckers ? "⚫" : "♟️"}</span>
                            </div>
                            <div>
                                <p className="text-sm font-semibold text-[color:var(--text-primary)]">
                                    {isCheckers ? "Checkers" : "Chess"}
                                </p>
                                {isCheckers && game.rule_type && (
                                    <p className="text-xs text-[color:var(--text-muted)]">
                                        {game.rule_type}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Host Info */}
                        <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-rose-200/70 to-rose-500/60 shadow-soft">
                                <div className="h-3 w-3 rounded-full bg-rose-500 shadow-glow" />
                            </div>
                            <div>
                                <span className="text-sm font-medium text-[color:var(--text-primary)]">
                                    {player1Short}
                                </span>
                                <p className="text-xs text-[color:var(--text-muted)]">Host</p>
                            </div>
                        </div>
                    </div>

                    <div className="flex w-full flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4 md:w-auto">
                        {/* Stake Amount */}
                        <div className="text-left sm:text-right">
                            <p className="text-lg font-semibold text-[color:var(--text-primary)] sm:text-xl">
                                ${(Number(game.stake) / 1_000_000).toFixed(2)}
                            </p>
                            <p className="text-xs uppercase tracking-wide text-[color:var(--text-muted)]">
                                USDC Stake
                            </p>
                        </div>

                        <Button
                            variant="primary"
                            size="sm"
                            className="w-full px-5 sm:w-auto"
                            onClick={() => handleJoinGame(game.id)}
                        >
                            Join Match
                        </Button>

                        <span className="text-xs text-[color:var(--text-muted)] sm:w-20 sm:text-right">
                            {getTimeSince(game.created_at)}
                        </span>
                    </div>
                </div>
            </Card>
        );
    };

    const renderTournamentCard = (tournament: Tournament) => {
        const spotsLeft = tournament.maxPlayers - tournament.playerCount;
        const isFull = spotsLeft <= 0;

        return (
            <Card key={tournament.id} className="p-4 sm:p-5 transition-all hover:border-[color:var(--text-accent)]/30 hover:shadow-lg">
                <div className="flex flex-col gap-4">
                    {/* Header */}
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400/20 to-orange-500/20">
                                <Trophy className="h-6 w-6 text-amber-500" />
                            </div>
                            <div>
                                <h3 className="text-lg font-semibold text-[color:var(--text-primary)]">
                                    {tournament.name}
                                </h3>
                                <div className="flex items-center gap-2 mt-1">
                                    <Badge variant="outline" className="text-xs">
                                        {tournament.gameType || "Checkers"}
                                    </Badge>
                                    <Badge
                                        variant="secondary"
                                        className={cn(
                                            "text-xs",
                                            isFull ? "bg-red-500/20 text-red-400" : "bg-[#8B4513]/20 text-amber-600"
                                        )}
                                    >
                                        {isFull ? "Full" : `${spotsLeft} spots left`}
                                    </Badge>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="rounded-lg bg-[color:var(--surface-muted)] p-3">
                            <div className="flex items-center gap-2 text-[color:var(--text-muted)]">
                                <Users className="h-4 w-4" />
                                <span className="text-xs">Players</span>
                            </div>
                            <p className="mt-1 text-sm font-semibold text-[color:var(--text-primary)]">
                                {tournament.playerCount}/{tournament.maxPlayers}
                            </p>
                        </div>

                        <div className="rounded-lg bg-[color:var(--surface-muted)] p-3">
                            <div className="flex items-center gap-2 text-[color:var(--text-muted)]">
                                <Coins className="h-4 w-4" />
                                <span className="text-xs">Entry</span>
                            </div>
                            <p className="mt-1 text-sm font-semibold text-[color:var(--text-primary)]">
                                {Number(tournament.entryFee) > 0 ? `$${tournament.entryFee}` : "Free"}
                            </p>
                        </div>

                        <div className="rounded-lg bg-[color:var(--surface-muted)] p-3">
                            <div className="flex items-center gap-2 text-[color:var(--text-muted)]">
                                <Trophy className="h-4 w-4" />
                                <span className="text-xs">Prize Pool</span>
                            </div>
                            <p className="mt-1 text-sm font-semibold text-[color:var(--text-primary)]">
                                ${tournament.prizePool}
                            </p>
                        </div>

                        <div className="rounded-lg bg-[color:var(--surface-muted)] p-3">
                            <div className="flex items-center gap-2 text-[color:var(--text-muted)]">
                                <Calendar className="h-4 w-4" />
                                <span className="text-xs">Starts</span>
                            </div>
                            <p className="mt-1 text-sm font-semibold text-[color:var(--text-primary)]">
                                {formatDate(tournament.startTime)}
                            </p>
                        </div>
                    </div>

                    {/* CTA */}
                    <Button
                        variant="brown"
                        className="w-full"
                        disabled={isFull}
                        onClick={() => handleRegisterTournament(tournament.id)}
                    >
                        {isFull ? "Tournament Full" : "Register Now"}
                    </Button>
                </div>
            </Card>
        );
    };

    const isLoading = isLoadingGames || isLoadingTournaments;

    return (
        <ErrorBoundary>
            <div className="mx-auto w-full max-w-7xl space-y-6 px-3 sm:px-4 md:px-6 lg:px-8">
                {/* Stats Summary */}
                <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible">
                    <Card className="p-4 sm:p-5 flex-shrink-0 min-w-[180px] lg:min-w-0">
                        <div className="flex items-center justify-between">
                            <div className="space-y-1">
                                <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--text-muted)] sm:text-sm">
                                    PvP Matches
                                </p>
                                <p className="text-2xl font-semibold text-[color:var(--text-primary)] sm:text-3xl">
                                    {stats.pendingPvP}
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[color:var(--text-accent)]/18 shadow-soft sm:h-12 sm:w-12">
                                <Gamepad2 className="h-5 w-5 sm:h-6 sm:w-6 text-[color:var(--text-accent)]" />
                            </div>
                        </div>
                        <div className="mt-3 flex items-center gap-2 text-xs text-[color:var(--text-muted)]">
                            <span className="h-2 w-2 rounded-full bg-[color:var(--text-accent)]" />
                            Awaiting opponents
                        </div>
                    </Card>

                    <Card className="p-4 sm:p-5 flex-shrink-0 min-w-[180px] lg:min-w-0">
                        <div className="flex items-center justify-between">
                            <div className="space-y-1">
                                <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--text-muted)] sm:text-sm">
                                    Open Tournaments
                                </p>
                                <p className="text-2xl font-semibold text-[color:var(--text-primary)] sm:text-3xl">
                                    {stats.openTournaments}
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/18 shadow-soft sm:h-12 sm:w-12">
                                <Trophy className="h-5 w-5 sm:h-6 sm:w-6 text-amber-500" />
                            </div>
                        </div>
                        <div className="mt-3 flex items-center gap-2 text-xs text-[color:var(--text-muted)]">
                            <span className="h-2 w-2 rounded-full bg-amber-500" />
                            Registration open
                        </div>
                    </Card>

                    <Card className="p-4 sm:p-5 flex-shrink-0 min-w-[180px] lg:min-w-0">
                        <div className="flex items-center justify-between">
                            <div className="space-y-1">
                                <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--text-muted)] sm:text-sm">
                                    Total Staked
                                </p>
                                <p className="text-2xl font-semibold text-[color:var(--text-primary)] sm:text-3xl">
                                    ${(stats.totalStaked / 1_000_000).toFixed(0)}
                                </p>
                            </div>
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--btn-primary-bg)] text-[color:var(--surface-contrast)] shadow-soft sm:h-12 sm:w-12">
                                <Coins className="h-5 w-5 sm:h-6 sm:w-6" />
                            </div>
                        </div>
                        <div className="mt-3 text-xs uppercase tracking-wide text-[color:var(--text-muted)]">
                            USDC in PvP matches
                        </div>
                    </Card>
                </div>

                {/* Tabbed Content */}
                <Tabs defaultValue="pvp" className="w-full">
                    <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="pvp" className="gap-2">
                            <Gamepad2 className="h-4 w-4" />
                            PvP Matches
                        </TabsTrigger>
                        <TabsTrigger value="tournaments" className="gap-2">
                            <Trophy className="h-4 w-4" />
                            Tournaments
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="pvp" className="mt-6 space-y-3">
                        <div className="flex items-center justify-between px-2">
                            <p className="text-sm text-[color:var(--text-muted)]">
                                {games.length > 0
                                    ? `${games.length} match${games.length > 1 ? 'es' : ''} waiting for opponents`
                                    : "No pending matches right now"}
                            </p>
                            <div className="flex items-center gap-3">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-xs"
                                    onClick={refreshData}
                                    disabled={isLoading}
                                >
                                    <svg
                                        className={cn("h-3 w-3 mr-1", isLoading && "animate-spin")}
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                                        />
                                    </svg>
                                    Refresh
                                </Button>
                                <div className="flex items-center gap-2 text-xs text-[color:var(--text-muted)]">
                                    <span
                                        className={cn(
                                            "h-2 w-2 rounded-full",
                                            isConnected ? "bg-[color:var(--success)] animate-pulse" : "bg-[color:var(--warning)]"
                                        )}
                                    />
                                    {isConnected ? "Live" : "Syncing..."}
                                </div>
                            </div>
                        </div>

                        {isLoadingGames ? (
                            <div className="flex items-center justify-center py-12">
                                <Loader2 className="h-8 w-8 animate-spin text-[color:var(--text-muted)]" />
                            </div>
                        ) : games.length > 0 ? (
                            <div className="space-y-3">
                                <div className="bg-[color:var(--surface-muted)]/50 border border-[color:var(--card-border)] rounded-lg p-3">
                                    <p className="text-xs text-[color:var(--text-secondary)]">
                                        🎮 <strong>Join a Match:</strong> Find an opponent instantly by joining any pending match below. Stakes and rules are set by the host.
                                    </p>
                                </div>
                                <div
                                    ref={gamesParentRef}
                                    className="max-h-[600px] overflow-auto"
                                    style={{ contain: 'strict' }}
                                >
                                    <div
                                        style={{
                                            height: `${gamesVirtualizer.getTotalSize()}px`,
                                            width: '100%',
                                            position: 'relative',
                                        }}
                                    >
                                        {virtualItems.map((virtualItem) => (
                                            <div
                                                key={virtualItem.key}
                                                style={{
                                                    position: 'absolute',
                                                    top: 0,
                                                    left: 0,
                                                    width: '100%',
                                                    transform: `translateY(${virtualItem.start}px)`,
                                                }}
                                            >
                                                <div className="pb-3">
                                                    {games[virtualItem.index] ? (
                                                        renderPvPMatchCard(games[virtualItem.index])
                                                    ) : (
                                                        <div className="text-center p-4 text-[color:var(--text-muted)]">
                                                            Loading game...
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <Card className="p-8 text-center sm:p-10">
                                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[color:var(--btn-secondary-bg)]">
                                    <Gamepad2 className="h-8 w-8 text-[color:var(--text-muted)]" />
                                </div>
                                <p className="mb-1 text-lg font-semibold text-[color:var(--text-primary)]">
                                    No pending matches
                                </p>
                                <p className="text-sm text-[color:var(--text-muted)]">
                                    Create a new match or check back soon!
                                </p>
                            </Card>
                        )}
                    </TabsContent>

                    <TabsContent value="tournaments" className="mt-6 space-y-3">
                        <div className="flex items-center justify-between px-2">
                            <p className="text-sm text-[color:var(--text-muted)]">
                                {tournaments.length > 0
                                    ? `${tournaments.length} tournament${tournaments.length > 1 ? 's' : ''} with open registration`
                                    : "No tournaments with open registration"}
                            </p>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={refreshData}
                                disabled={isLoading}
                            >
                                <svg
                                    className={cn("h-3 w-3 mr-1", isLoading && "animate-spin")}
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                                    />
                                </svg>
                                Refresh
                            </Button>
                        </div>

                        {isLoadingTournaments ? (
                            <div className="flex items-center justify-center py-12">
                                <Loader2 className="h-8 w-8 animate-spin text-[color:var(--text-muted)]" />
                            </div>
                        ) : tournaments.length > 0 ? (
                            <div className="space-y-4">
                                {tournaments.map(renderTournamentCard)}
                            </div>
                        ) : (
                            <Card className="p-8 text-center sm:p-10">
                                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20">
                                    <Trophy className="h-8 w-8 text-amber-500" />
                                </div>
                                <p className="mb-1 text-lg font-semibold text-[color:var(--text-primary)]">
                                    No tournaments open
                                </p>
                                <p className="text-sm text-[color:var(--text-muted)]">
                                    Create a tournament or check back for upcoming events!
                                </p>
                            </Card>
                        )}
                    </TabsContent>
                </Tabs>
            </div>
        </ErrorBoundary>
    );
}
