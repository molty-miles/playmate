"use client";

import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { Game, GameStatus } from "@onchain-checkers/shared-types";
import { useExistingSocket } from "../lib/useSocket";
import { SwipeableSection } from "./SwipeableSection";
import { useIsMobile } from "../hooks/useMediaQuery";

interface ActiveGamesProps {
  onGameJoined: (gameId: string) => void;
}

export function ActiveGames({ onGameJoined }: ActiveGamesProps) {
  const { address } = useAccount();
  const { socket, isConnected } = useExistingSocket();
  const isMobile = useIsMobile();
  const [games, setGames] = useState<Game[]>([]);
  const [stats, setStats] = useState({
    activeGames: 0,
    waiting: 0,
    totalStaked: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchGames = async () => {
      if (!address) return;

      try {
        setIsLoading(true);
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/games/active`
        );

        if (response.ok) {
          const data = await response.json();
          const payload = data?.data ?? data;
          const gamesList: Game[] = payload?.games ?? [];
          setGames(gamesList);

          // Calculate stats
          const active = gamesList.filter((g: Game) => g.status === GameStatus.PLAYING).length;
          const waiting = gamesList.filter((g: Game) => g.status === GameStatus.WAITING).length;
          const totalStaked = gamesList.reduce((sum: number, g: Game) => sum + Number(g.stake), 0);

          setStats({
            activeGames: active,
            waiting,
            totalStaked,
          });
        }
      } catch (error) {
        console.error("Error fetching active games:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchGames();

    // Poll for updates every 5 seconds
    const interval = setInterval(fetchGames, 5000);

    return () => clearInterval(interval);
  }, [address]);

  const getTimeSince = (timestamp: string | Date) => {
    const now = Date.now();
    const then = new Date(timestamp).getTime();
    const diff = now - then;

    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) return `${minutes} min ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;

    const days = Math.floor(hours / 24);
    return `${days} day${days > 1 ? 's' : ''} ago`;
  };

  const handleJoinGame = (gameId: string) => {
    onGameJoined(gameId);
  };

  const handleWatchGame = (gameId: string) => {
    onGameJoined(gameId);
  };

  if (isLoading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-4"></div>
          <p className="font-medium" style={{ color: 'var(--text-primary)' }}>
            Loading active games...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 space-y-4 sm:space-y-6">
      {/* Stats Cards - Conditional Rendering */}
      {isMobile ? (
        <SwipeableSection
          sections={[
            // Active Games Card
            <div key="active" className="glass rounded-xl sm:rounded-2xl p-4 sm:p-5 md:p-6 h-full">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs sm:text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Active Games
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                    {stats.activeGames}
                  </p>
                </div>
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: 'var(--success)' }}>
                  <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>In Progress</span>
              </div>
            </div>,

            // Waiting Card
            <div key="waiting" className="glass rounded-xl sm:rounded-2xl p-4 sm:p-5 md:p-6 h-full">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs sm:text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Waiting
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                    {stats.waiting}
                  </p>
                </div>
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: 'var(--warning)' }}>
                  <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-yellow-400"></div>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Looking for opponent</span>
              </div>
            </div>,

            // Total Staked Card
            <div key="staked" className="glass rounded-xl sm:rounded-2xl p-4 sm:p-5 md:p-6 h-full">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs sm:text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Total Staked
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                    ${(stats.totalStaked / 1_000_000).toFixed(0)}
                  </p>
                </div>
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: 'var(--btn-primary-bg)' }}>
                  <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
              <div className="mt-2">
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>USDC</span>
              </div>
            </div>,
          ]}
          sectionLabels={["Active", "Waiting", "Staked"]}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
          <div className="glass rounded-xl sm:rounded-2xl p-4 sm:p-5 md:p-6 hover:scale-105 transition-transform">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs sm:text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Active Games
                </p>
                <p className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  {stats.activeGames}
                </p>
              </div>
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: 'var(--success)' }}>
                <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>In Progress</span>
            </div>
          </div>

          <div className="glass rounded-xl sm:rounded-2xl p-4 sm:p-5 md:p-6 hover:scale-105 transition-transform">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs sm:text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Waiting
                </p>
                <p className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  {stats.waiting}
                </p>
              </div>
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: 'var(--warning)' }}>
                <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-yellow-400"></div>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Looking for opponent</span>
            </div>
          </div>

          <div className="glass rounded-xl sm:rounded-2xl p-4 sm:p-5 md:p-6 hover:scale-105 transition-transform">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs sm:text-sm font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Total Staked
                </p>
                <p className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  ${(stats.totalStaked / 1_000_000).toFixed(0)}
                </p>
              </div>
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: 'var(--btn-primary-bg)' }}>
                <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <div className="mt-2">
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>USDC</span>
            </div>
          </div>
        </div>
      )}

      {/* Available Games List */}
      <div className="glass rounded-xl sm:rounded-2xl p-4 sm:p-5 md:p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 sm:mb-6 gap-2">
          <h2 className="text-xl sm:text-2xl font-display font-bold" style={{ color: 'var(--text-primary)' }}>
            Available Games
          </h2>
          <div className="flex items-center gap-2 text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
            Live updates
          </div>
        </div>

        {games.length > 0 ? (
          <div className="space-y-3">
            {games.map((game) => {
              const isWaiting = game.status === GameStatus.WAITING;
              const isInProgress = game.status === GameStatus.PLAYING;
              const canJoin = isWaiting && !game.player2_id;

              const player1Short = game.player1_id
                ? `${game.player1_id.slice(0, 6)}...${game.player1_id.slice(-4)}`
                : "Unknown";
              const player2Short = game.player2_id
                ? `${game.player2_id.slice(0, 6)}...${game.player2_id.slice(-4)}`
                : "Waiting for opponent...";

              return (
                <div
                  key={game.id}
                  className="card p-3 sm:p-4 md:p-5 transition-all"
                >
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 md:gap-0">
                    {/* Left side - Players */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 md:gap-6 flex-1 w-full md:w-auto">
                      {/* Status Badge */}
                      <div className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-xs font-semibold flex-shrink-0 ${
                        isInProgress
                          ? 'bg-green-500/20 text-green-300 border border-green-500/30'
                          : 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/30'
                      }`}>
                        {isInProgress ? 'In Progress' : 'Waiting'}
                      </div>

                      {/* Players */}
                      <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-red-500/20 flex items-center justify-center flex-shrink-0">
                            <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-red-500"></div>
                          </div>
                          <span className="font-medium text-xs sm:text-sm truncate max-w-[100px] sm:max-w-none" style={{ color: 'var(--text-primary)' }}>
                            {player1Short}
                          </span>
                        </div>

                        <span className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>vs</span>

                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                            <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-blue-500"></div>
                          </div>
                          <span className={`font-medium text-xs sm:text-sm truncate max-w-[100px] sm:max-w-none ${canJoin ? 'italic' : ''}`}
                            style={{ color: canJoin ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                            {player2Short}
                          </span>
                        </div>
                      </div>

                      {/* Current Turn Indicator */}
                      {isInProgress && (
                        <div className="flex items-center gap-2 px-3 py-1 rounded-lg"
                          style={{ background: 'var(--card-bg)' }}>
                          <div className={`w-2 h-2 rounded-full ${
                            game.current_turn === 'red' ? 'bg-red-500' : 'bg-blue-500'
                          }`}></div>
                          <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                            {game.current_turn === 'red' ? 'Red' : 'Black'}'s turn
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Right side - Stake and Actions */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 w-full md:w-auto">
                      {/* Stake Amount */}
                      <div className="text-left sm:text-right">
                        <p className="text-lg sm:text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                          ${(Number(game.stake) / 1_000_000).toFixed(2)}
                        </p>
                        <p className="text-xs capitalize" style={{ color: 'var(--text-muted)' }}>
                          {game.rule_type}
                        </p>
                      </div>

                      {/* Action Button */}
                      {canJoin ? (
                        <button
                          onClick={() => handleJoinGame(game.id)}
                          className="btn-primary px-4 sm:px-6 py-2 sm:py-3 text-sm sm:text-base w-full sm:w-auto"
                        >
                          Join Game
                        </button>
                      ) : isInProgress ? (
                        <button
                          onClick={() => handleWatchGame(game.id)}
                          className="btn-secondary px-4 sm:px-6 py-2 sm:py-3 text-sm sm:text-base w-full sm:w-auto"
                        >
                          Watch
                        </button>
                      ) : null}

                      {/* Time */}
                      <span className="text-xs sm:w-20 sm:text-right" style={{ color: 'var(--text-muted)' }}>
                        {getTimeSince(game.created_at)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16">
            <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8" style={{ color: 'var(--text-muted)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <p className="font-medium text-lg mb-2" style={{ color: 'var(--text-primary)' }}>
              No active games
            </p>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Create a new game to get started!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
