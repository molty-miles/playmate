"use client";

import { useEffect, useState } from "react";
import { Lobby } from "@/components/Lobby";
import { GameRoom } from "@/components/GameRoom";
import { Dashboard } from "@/components/Dashboard";
import { ActiveGames } from "@/components/ActiveGames";
import { FreePlayLobby } from "@/components/FreePlayLobby";
import { useAccount } from "wagmi";
import { ConnectWallet } from "@/components/ConnectWallet";
import { useTheme } from "@/lib/ThemeContext";
import { useExistingSocket } from "@/lib/useSocket";
import type { Game } from "@onchain-checkers/shared-types";

type View = "play" | "practice" | "active" | "stats" | "game";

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
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-3 sm:py-4">
          <div className="flex justify-between items-center gap-2 sm:gap-3">
            {/* Logo */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg md:text-xl font-display font-bold leading-tight truncate"
                  style={{ color: 'var(--text-primary)' }}>
                  Onchain Checkers
                </h1>
                <p className="text-xs font-medium hidden sm:block"
                  style={{ color: 'var(--text-secondary)' }}>
                  Stake. Play. Win.
                </p>
              </div>
            </div>

            {/* Navigation & Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3">
              {/* Navigation Tabs - Hidden on mobile */}
              <div className="hidden md:flex items-center gap-1 lg:gap-2 bg-white/5 rounded-lg p-1">
                <button
                  onClick={() => setCurrentView("play")}
                  className={`px-3 lg:px-5 py-2 lg:py-2.5 rounded-lg font-medium text-sm transition-all ${
                    currentView === "play"
                      ? "bg-white/20 text-white shadow-lg"
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  }`}
                >
                  Play
                </button>
                <button
                  onClick={() => setCurrentView("practice")}
                  className={`px-3 lg:px-5 py-2 lg:py-2.5 rounded-lg font-medium text-sm transition-all ${
                    currentView === "practice"
                      ? "bg-white/20 text-white shadow-lg"
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  }`}
                >
                  Practice
                </button>
                <button
                  onClick={() => setCurrentView("active")}
                  className={`px-3 lg:px-5 py-2 lg:py-2.5 rounded-lg font-medium text-sm transition-all ${
                    currentView === "active"
                      ? "bg-white/20 text-white shadow-lg"
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  }`}
                >
                  Active
                </button>
                <button
                  onClick={() => setCurrentView("stats")}
                  className={`px-3 lg:px-5 py-2 lg:py-2.5 rounded-lg font-medium text-sm transition-all ${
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
                className="p-2 sm:p-2.5 md:p-3 rounded-lg bg-white/10 hover:bg-white/20 transition-all"
                title={`Switch to ${theme === 'maple' ? 'Purple' : 'Maple'} theme`}
              >
                <svg className="w-4 h-4 sm:w-5 sm:h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                </svg>
              </button>

              {/* Wallet Display */}
              <div className="glass px-2 sm:px-3 md:px-4 py-2 sm:py-2.5 rounded-lg">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-green-400"></div>
                  <span className="text-xs sm:text-sm font-mono font-medium"
                    style={{ color: 'var(--text-primary)' }}>
                    {address?.slice(0, 4)}...{address?.slice(-3)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8 pb-20 sm:pb-24 md:pb-8">
        {currentView === "play" && (
          <Lobby
            onGameCreated={handleGameCreated}
            onGameJoined={handleGameJoined}
          />
        )}
        {currentView === "practice" && (
          <FreePlayLobby onGameCreated={handleGameCreated} />
        )}
        {currentView === "active" && (
          <ActiveGames onGameJoined={handleGameJoined} />
        )}
        {currentView === "stats" && <Dashboard />}
        {currentView === "game" && currentGameId && (
          <GameRoom key={currentGameId} gameId={currentGameId} onBack={handleBackToLobby} />
        )}
      </main>

      {/* Bottom Navigation - Visible only on mobile */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 glass border-t safe-area-bottom" style={{ borderColor: 'var(--glass-border)' }}>
        <div className="flex items-center justify-around px-1 py-2.5">
          <button
            onClick={() => setCurrentView("play")}
            className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-lg transition-all min-w-0 ${
              currentView === "play"
                ? "bg-white/20"
                : "hover:bg-white/10"
            }`}
          >
            <svg className={`w-5 h-5 flex-shrink-0 ${currentView === "play" ? "text-white" : "text-white/70"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className={`text-xs font-medium ${currentView === "play" ? "text-white" : "text-white/70"}`}>
              Play
            </span>
          </button>
          <button
            onClick={() => setCurrentView("practice")}
            className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-lg transition-all min-w-0 ${
              currentView === "practice"
                ? "bg-white/20"
                : "hover:bg-white/10"
            }`}
          >
            <svg className={`w-5 h-5 flex-shrink-0 ${currentView === "practice" ? "text-white" : "text-white/70"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            <span className={`text-xs font-medium ${currentView === "practice" ? "text-white" : "text-white/70"}`}>
              Practice
            </span>
          </button>
          <button
            onClick={() => setCurrentView("active")}
            className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-lg transition-all min-w-0 ${
              currentView === "active"
                ? "bg-white/20"
                : "hover:bg-white/10"
            }`}
          >
            <svg className={`w-5 h-5 flex-shrink-0 ${currentView === "active" ? "text-white" : "text-white/70"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <span className={`text-xs font-medium ${currentView === "active" ? "text-white" : "text-white/70"}`}>
              Active
            </span>
          </button>
          <button
            onClick={() => setCurrentView("stats")}
            className={`flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-lg transition-all min-w-0 ${
              currentView === "stats"
                ? "bg-white/20"
                : "hover:bg-white/10"
            }`}
          >
            <svg className={`w-5 h-5 flex-shrink-0 ${currentView === "stats" ? "text-white" : "text-white/70"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <span className={`text-xs font-medium ${currentView === "stats" ? "text-white" : "text-white/70"}`}>
              Stats
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
