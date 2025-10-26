"use client";

import { useState } from "react";
import { Lobby } from "@/components/Lobby";
import { GameRoom } from "@/components/GameRoom";
import { Dashboard } from "@/components/Dashboard";
import { useAccount } from "wagmi";
import { ConnectWallet } from "@/components/ConnectWallet";

type View = "lobby" | "game" | "dashboard";

export default function Home() {
  const { address, isConnected } = useAccount();
  const [currentView, setCurrentView] = useState<View>("lobby");
  const [currentGameId, setCurrentGameId] = useState<string | null>(null);

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full">
          <h1 className="text-4xl font-bold text-center mb-2 text-gray-800">
            SkillPot Checkers
          </h1>
          <p className="text-center text-gray-600 mb-8">
            Skill-based real-money checkers on Base
          </p>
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
    setCurrentView("lobby");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <header className="bg-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold text-gray-800">
              SkillPot Checkers
            </h1>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setCurrentView("lobby")}
                className={`px-4 py-2 rounded-lg ${
                  currentView === "lobby"
                    ? "bg-primary-500 text-white"
                    : "bg-gray-200 text-gray-700"
                }`}
              >
                Lobby
              </button>
              <button
                onClick={() => setCurrentView("dashboard")}
                className={`px-4 py-2 rounded-lg ${
                  currentView === "dashboard"
                    ? "bg-primary-500 text-white"
                    : "bg-gray-200 text-gray-700"
                }`}
              >
                Dashboard
              </button>
              <div className="bg-gray-100 px-4 py-2 rounded-lg">
                <span className="text-sm text-gray-600">
                  {address?.slice(0, 6)}...{address?.slice(-4)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentView === "lobby" && (
          <Lobby
            onGameCreated={handleGameCreated}
            onGameJoined={handleGameJoined}
          />
        )}
        {currentView === "game" && currentGameId && (
          <GameRoom gameId={currentGameId} onBack={handleBackToLobby} />
        )}
        {currentView === "dashboard" && <Dashboard />}
      </main>
    </div>
  );
}
