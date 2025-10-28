"use client";

import { useState, useEffect } from "react";
import { RuleType, MatchmakingType } from "@onchain-checkers/shared-types";
import { useExistingSocket } from "../lib/useSocket";
import { InviteCodeDisplay } from "./InviteCodeDisplay";

interface LobbyProps {
  onGameCreated: (gameId: string) => void;
  onGameJoined: (gameId: string) => void;
}

const RULE_OPTIONS = [
  { value: RuleType.AMERICAN, name: "American", emoji: "🇺🇸" },
  { value: RuleType.INTERNATIONAL, name: "International", emoji: "🌍" },
  { value: RuleType.FRENCH, name: "French", emoji: "🇫🇷" },
  { value: RuleType.BRAZILIAN, name: "Brazilian", emoji: "🇧🇷" },
  { value: RuleType.TURKISH, name: "Turkish", emoji: "🇹🇷" },
  { value: RuleType.RUSSIAN, name: "Russian", emoji: "🇷🇺" },
];

const QUICK_STAKES = [5, 10, 25, 50, 100];

export function Lobby({ onGameCreated, onGameJoined }: LobbyProps) {
  const { socket, isConnected } = useExistingSocket();
  const [ruleType, setRuleType] = useState<RuleType>(RuleType.AMERICAN);
  const [stake, setStake] = useState("10");
  const [matchmakingType, setMatchmakingType] = useState<MatchmakingType>(MatchmakingType.AUTO);
  const [inviteCode, setInviteCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState<string>("");
  const [createdGame, setCreatedGame] = useState<{ id: string; invite_code?: string } | null>(null);

  // Check for invite code in URL on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const inviteParam = params.get("invite");
      if (inviteParam) {
        setInviteCode(inviteParam.toUpperCase());
        window.history.replaceState({}, "", window.location.pathname);
      }
    }
  }, []);

  // Listen for socket events
  useEffect(() => {
    if (!socket) return;

    socket.on("game_created", (game) => {
      console.log("Game created:", game);
      setIsCreating(false);

      if (game.matchmaking_type === "invite" && game.invite_code) {
        setCreatedGame({ id: game.id, invite_code: game.invite_code });
      } else {
        onGameCreated(game.id);
      }
    });

    socket.on("game_matched", (game) => {
      console.log("Game matched:", game);
      setIsCreating(false);
      setIsJoining(false);
      onGameJoined(game.id);
    });

    socket.on("error", (error) => {
      console.error("Socket error:", error);
      setError(error.message || "An error occurred");
      setIsCreating(false);
      setIsJoining(false);
    });

    return () => {
      socket.off("game_created");
      socket.off("game_matched");
      socket.off("error");
    };
  }, [socket, onGameCreated, onGameJoined]);

  const handleCreateGame = async () => {
    if (!socket || !isConnected) {
      setError("Not connected to server");
      return;
    }

    try {
      setError("");
      setIsCreating(true);
      const stakeInSmallestUnit = (parseFloat(stake) * 1_000_000).toString();

      socket.emit("create_game", {
        rule_type: ruleType,
        stake: stakeInSmallestUnit,
        matchmaking_type: matchmakingType,
      });
    } catch (error) {
      console.error("Error creating game:", error);
      setError("Failed to create game");
      setIsCreating(false);
    }
  };

  const handleJoinWithCode = async () => {
    if (!socket || !isConnected) {
      setError("Not connected to server");
      return;
    }

    try {
      setError("");
      setIsJoining(true);

      socket.emit("join_game", {
        invite_code: inviteCode,
      });
    } catch (error) {
      console.error("Error joining game:", error);
      setError("Failed to join game");
      setIsJoining(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Connection Status */}
      {!isConnected && (
        <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border-2 border-yellow-300 rounded-2xl p-4 text-yellow-800 shadow-lg animate-pulse">
          <div className="flex items-center gap-3">
            <span className="text-2xl animate-spin-slow">⚠️</span>
            <span className="font-heading font-semibold">Connecting to server...</span>
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="bg-gradient-to-r from-red-50 to-pink-50 border-2 border-red-300 rounded-2xl p-4 shadow-lg">
          <div className="flex items-center gap-3">
            <span className="text-2xl">❌</span>
            <span className="font-heading font-semibold text-red-800">{error}</span>
          </div>
        </div>
      )}

      {/* Invite Code Display */}
      {createdGame && createdGame.invite_code && (
        <InviteCodeDisplay
          inviteCode={createdGame.invite_code}
          gameId={createdGame.id}
        />
      )}

      {/* Create Game Section */}
      <div className="relative overflow-hidden bg-gradient-to-br from-white to-purple-50 rounded-3xl shadow-playful p-8 border-2 border-purple-100">
        {/* Decorative background elements */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-game-purple-200 rounded-full blur-3xl opacity-20 animate-float"></div>
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-game-pink-200 rounded-full blur-3xl opacity-20 animate-float" style={{ animationDelay: '1s' }}></div>

        <div className="relative z-10">
          {/* Header */}
          <div className="flex items-center gap-3 mb-6">
            <span className="text-5xl animate-bounce-slow">🎮</span>
            <h2 className="text-3xl font-display text-transparent bg-clip-text bg-gradient-to-r from-game-purple-600 to-game-pink-600">
              Create New Game
            </h2>
          </div>

          <div className="space-y-6">
            {/* Rule Type Selection - Visual Cards */}
            <div>
              <label className="block text-sm font-heading font-semibold text-gray-700 mb-3">
                Choose Your Battle Style
              </label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {RULE_OPTIONS.map((rule) => (
                  <button
                    key={rule.value}
                    onClick={() => setRuleType(rule.value)}
                    className={`relative p-4 rounded-2xl border-2 transition-all duration-300 transform hover:scale-105 ${
                      ruleType === rule.value
                        ? "border-game-purple-500 bg-gradient-to-br from-game-purple-50 to-game-pink-50 shadow-lg scale-105"
                        : "border-gray-200 bg-white hover:border-game-purple-300 hover:shadow-md"
                    }`}
                  >
                    <span className="text-3xl mb-2 block">{rule.emoji}</span>
                    <span className="font-heading text-sm font-semibold">{rule.name}</span>
                    {ruleType === rule.value && (
                      <div className="absolute -top-2 -right-2 w-7 h-7 bg-gradient-to-r from-game-purple-500 to-game-pink-500 rounded-full flex items-center justify-center shadow-lg animate-bounce-slow">
                        <span className="text-white text-sm font-bold">✓</span>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Stake Amount */}
            <div>
              <label className="block text-sm font-heading font-semibold text-gray-700 mb-2">
                Stake Amount 💰
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={stake}
                  onChange={(e) => setStake(e.target.value)}
                  min="1"
                  step="1"
                  className="w-full px-6 py-4 text-2xl font-heading font-bold border-2 border-gray-200 rounded-2xl focus:border-game-purple-500 focus:ring-4 focus:ring-game-purple-100 transition-all bg-gradient-to-r from-white to-purple-50"
                  placeholder="10"
                />
                <span className="absolute right-6 top-1/2 -translate-y-1/2 text-gray-400 font-heading font-semibold">
                  USDC
                </span>
              </div>
              {/* Quick stake buttons */}
              <div className="flex gap-2 mt-3">
                {QUICK_STAKES.map((amount) => (
                  <button
                    key={amount}
                    onClick={() => setStake(amount.toString())}
                    className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-purple-100 to-pink-100 hover:from-purple-200 hover:to-pink-200 text-game-purple-700 font-heading text-sm font-bold transition-all transform hover:scale-105 shadow-sm hover:shadow-md"
                  >
                    {amount}
                  </button>
                ))}
              </div>
            </div>

            {/* Matchmaking Type */}
            <div>
              <label className="block text-sm font-heading font-semibold text-gray-700 mb-3">
                Find Opponent
              </label>
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setMatchmakingType(MatchmakingType.AUTO)}
                  className={`group relative overflow-hidden py-5 px-6 rounded-2xl font-heading font-bold shadow-lg transition-all transform hover:scale-105 ${
                    matchmakingType === MatchmakingType.AUTO
                      ? "bg-gradient-to-r from-game-cyan-400 to-blue-500 text-white shadow-xl scale-105"
                      : "bg-white text-gray-700 border-2 border-gray-200 hover:border-game-cyan-300"
                  }`}
                >
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    <span className="text-2xl">🎲</span>
                    <span>Auto-Match</span>
                  </span>
                  {matchmakingType === MatchmakingType.AUTO && (
                    <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity"></div>
                  )}
                </button>
                <button
                  onClick={() => setMatchmakingType(MatchmakingType.INVITE)}
                  className={`group relative overflow-hidden py-5 px-6 rounded-2xl font-heading font-bold shadow-lg transition-all transform hover:scale-105 ${
                    matchmakingType === MatchmakingType.INVITE
                      ? "bg-gradient-to-r from-game-pink-400 to-game-purple-500 text-white shadow-xl scale-105"
                      : "bg-white text-gray-700 border-2 border-gray-200 hover:border-game-pink-300"
                  }`}
                >
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    <span className="text-2xl">👥</span>
                    <span>Invite Friend</span>
                  </span>
                  {matchmakingType === MatchmakingType.INVITE && (
                    <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity"></div>
                  )}
                </button>
              </div>
            </div>

            {/* Create Button */}
            <button
              onClick={handleCreateGame}
              disabled={!isConnected || isCreating}
              className="btn-playful w-full py-5 rounded-2xl bg-gradient-to-r from-game-purple-600 to-game-pink-600 text-white font-heading text-xl font-bold shadow-xl hover:shadow-2xl transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <span className="flex items-center justify-center gap-3">
                <span className="text-2xl">🚀</span>
                <span>{isCreating ? "Creating..." : `Start Game • ${stake} USDC`}</span>
                <span className="text-2xl">🎯</span>
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Join with Invite Code */}
      <div className="relative overflow-hidden bg-gradient-to-br from-white to-cyan-50 rounded-3xl shadow-playful p-8 border-2 border-cyan-100">
        {/* Decorative elements */}
        <div className="absolute top-0 left-0 w-32 h-32 bg-game-cyan-200 rounded-full blur-3xl opacity-20 animate-float"></div>

        <div className="relative z-10">
          {/* Header */}
          <div className="flex items-center gap-3 mb-6">
            <span className="text-5xl">🎫</span>
            <h2 className="text-3xl font-display text-transparent bg-clip-text bg-gradient-to-r from-game-cyan-600 to-blue-600">
              Join with Code
            </h2>
          </div>

          <div className="space-y-4">
            <div className="relative">
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="ABCD1234"
                maxLength={8}
                className="w-full px-6 py-4 text-3xl font-mono font-bold text-center border-2 border-gray-200 rounded-2xl focus:border-game-cyan-500 focus:ring-4 focus:ring-game-cyan-100 transition-all bg-gradient-to-r from-white to-cyan-50 uppercase tracking-wider"
              />
              <span className="block text-center text-sm text-gray-500 font-heading mt-2">
                Enter 8-character invite code
              </span>
            </div>

            <button
              onClick={handleJoinWithCode}
              disabled={!isConnected || inviteCode.length !== 8 || isJoining}
              className="btn-playful w-full py-5 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-600 text-white font-heading text-xl font-bold shadow-xl hover:shadow-2xl transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <span className="flex items-center justify-center gap-3">
                <span className="text-2xl">✨</span>
                <span>{isJoining ? "Joining..." : "Join Game"}</span>
                <span className="text-2xl">🎮</span>
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
