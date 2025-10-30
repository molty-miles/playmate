"use client";

import { useEffect, useState } from "react";
import { Lobby } from "@/components/Lobby";
import { GameRoom } from "@/components/GameRoom";
import { Dashboard } from "@/components/Dashboard";
import { ActiveGames } from "@/components/ActiveGames";
import { useAccount } from "wagmi";
import { ConnectWallet } from "@/components/ConnectWallet";
import { useTheme } from "@/lib/ThemeContext";
import { useExistingSocket } from "@/lib/useSocket";
import type { Game } from "@onchain-checkers/shared-types";

type View = "play" | "active" | "stats" | "game";

export default function Home() {
  const { address, isConnected } = useAccount();
  const { theme, toggleTheme } = useTheme();
  const { socket } = useExistingSocket();
  const [currentView, setCurrentView] = useState<View>("play");
  const [currentGameId, setCurrentGameId] = useState<string | null>(null);

  useEffect(() => {
    if (!socket) return;

    const handleGameMatched = (game: Game) => {
      setCurrentGameId(game.id);
      setCurrentView("game");
    };

    socket.on("game_matched", handleGameMatched);

    return () => {
      socket.off("game_matched", handleGameMatched);
    };
  }, [socket]);

  if (!isConnected) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4"
        style={{ background: 'var(--bg-primary)' }}>
        <div className="glass rounded-3xl p-10 max-w-md w-full">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-display font-bold mb-2"
              style={{ color: 'var(--text-primary)' }}>
              Onchain Checkers
            </h1>
            <p className="text-lg"
              style={{ color: 'var(--text-secondary)' }}>
              Stake. Play. Win.
            </p>
          </div>
          <ConnectWallet />
        </div>
      </div>
    );
  }

  const handleGameCreated = (gameId: string) => {
    setCurrentGameId(gameId);
    setCurrentView("game");
  };

  const handleGameJoined = (gameId: string) => {
    setCurrentGameId(gameId);
    setCurrentView("game");
  };

  const handleBackToLobby = () => {
    setCurrentGameId(null);
    setCurrentView("play");
  };

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      {/* Header */}
      <header className="glass border-b" style={{ borderColor: 'var(--glass-border)' }}>
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div>
                <h1 className="text-xl font-display font-bold leading-tight"
                  style={{ color: 'var(--text-primary)' }}>
                  Onchain Checkers
                </h1>
                <p className="text-xs font-medium"
                  style={{ color: 'var(--text-secondary)' }}>
                  Stake. Play. Win.
                </p>
              </div>
            </div>

            {/* Navigation & Controls */}
            <div className="flex items-center gap-3">
              {/* Navigation Tabs */}
              <div className="flex items-center gap-2 bg-white/5 rounded-lg p-1">
                <button
                  onClick={() => setCurrentView("play")}
                  className={`px-5 py-2.5 rounded-lg font-medium transition-all ${
                    currentView === "play"
                      ? "bg-white/20 text-white shadow-lg"
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  }`}
                >
                  Play
                </button>
                <button
                  onClick={() => setCurrentView("active")}
                  className={`px-5 py-2.5 rounded-lg font-medium transition-all ${
                    currentView === "active"
                      ? "bg-white/20 text-white shadow-lg"
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  }`}
                >
                  Active Games
                </button>
                <button
                  onClick={() => setCurrentView("stats")}
                  className={`px-5 py-2.5 rounded-lg font-medium transition-all ${
                    currentView === "stats"
                      ? "bg-white/20 text-white shadow-lg"
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  }`}
                >
                  Stats
                </button>
              </div>

              {/* Theme Toggle */}
              <button
                onClick={toggleTheme}
                className="p-3 rounded-lg bg-white/10 hover:bg-white/20 transition-all"
                title={`Switch to ${theme === 'maple' ? 'Purple' : 'Maple'} theme`}
              >
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                </svg>
              </button>

              {/* Wallet Display */}
              <div className="glass px-4 py-2.5 rounded-lg">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-green-400"></div>
                  <span className="text-sm font-mono font-medium"
                    style={{ color: 'var(--text-primary)' }}>
                    {address?.slice(0, 6)}...{address?.slice(-4)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {currentView === "play" && (
          <Lobby
            onGameCreated={handleGameCreated}
            onGameJoined={handleGameJoined}
          />
        )}
        {currentView === "active" && (
          <ActiveGames onGameJoined={handleGameJoined} />
        )}
        {currentView === "stats" && <Dashboard />}
        {currentView === "game" && currentGameId && (
          <GameRoom key={currentGameId} gameId={currentGameId} onBack={handleBackToLobby} />
        )}
      </main>
    </div>
  );
}
