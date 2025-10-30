"use client";

import { useState } from "react";
import { RuleType, AIDifficulty, GameMode, MatchmakingType } from "@onchain-checkers/shared-types";
import { useExistingSocket } from "../lib/useSocket";

interface FreePlayLobbyProps {
  onGameCreated: (gameId: string) => void;
}

const RULE_OPTIONS = [
  { value: RuleType.AMERICAN, label: "American", description: "8x8 board, kings move one space" },
  { value: RuleType.INTERNATIONAL, label: "International", description: "10x10 board, flying kings" },
];

const DIFFICULTY_OPTIONS = [
  {
    value: AIDifficulty.EASY,
    label: "Easy",
    description: "Perfect for beginners",
    icon: "😊",
    color: "var(--success)"
  },
  {
    value: AIDifficulty.MEDIUM,
    label: "Medium",
    description: "Balanced challenge",
    icon: "🤔",
    color: "var(--warning)"
  },
  {
    value: AIDifficulty.HARD,
    label: "Hard",
    description: "Expert level AI",
    icon: "😈",
    color: "var(--error)"
  },
];

export function FreePlayLobby({ onGameCreated }: FreePlayLobbyProps) {
  const { socket, isConnected } = useExistingSocket();
  const [ruleType, setRuleType] = useState<RuleType>(RuleType.AMERICAN);
  const [difficulty, setDifficulty] = useState<AIDifficulty>(AIDifficulty.MEDIUM);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateGame = () => {
    if (!isConnected || !socket) {
      setError("Not connected to server");
      return;
    }

    setIsCreating(true);
    setError(null);

    // Emit create game event with free play mode
    socket.emit("create_game", {
      rule_type: ruleType,
      stake: "0", // No stake in free play
      matchmaking_type: MatchmakingType.AUTO,
      game_mode: GameMode.FREE_PLAY,
      ai_difficulty: difficulty,
    });

    // Listen for game created
    socket.once("game_created", (game) => {
      setIsCreating(false);
      onGameCreated(game.id);
    });

    // Listen for errors
    socket.once("error", (err) => {
      setIsCreating(false);
      setError(err.message || "Failed to create game");
    });
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl sm:text-4xl font-display font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
          Free Play Mode
        </h1>
        <p className="text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
          Practice your skills against AI opponents. No stakes, no rewards - just pure gameplay!
        </p>
      </div>

      {/* Error Display */}
      {error && (
        <div className="glass rounded-xl p-4 border-2" style={{ borderColor: 'var(--error)' }}>
          <div className="flex items-center gap-3">
            <svg className="w-5 h-5 flex-shrink-0" style={{ color: 'var(--error)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-sm font-medium" style={{ color: 'var(--error)' }}>{error}</p>
          </div>
        </div>
      )}

      <div className="glass rounded-xl sm:rounded-2xl p-4 sm:p-6 space-y-6">
        {/* Rule Type Selection */}
        <div>
          <label className="block text-sm font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>
            Game Rules
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {RULE_OPTIONS.map((rule) => (
              <button
                key={rule.value}
                onClick={() => setRuleType(rule.value)}
                className={`p-4 rounded-xl border-2 transition-all text-left ${
                  ruleType === rule.value
                    ? 'border-white bg-white/10 scale-105'
                    : 'border-white/20 hover:border-white/40 hover:bg-white/5'
                }`}
              >
                <div className="font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
                  {rule.label}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {rule.description}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Difficulty Selection */}
        <div>
          <label className="block text-sm font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>
            AI Difficulty
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {DIFFICULTY_OPTIONS.map((diff) => (
              <button
                key={diff.value}
                onClick={() => setDifficulty(diff.value)}
                className={`p-4 rounded-xl border-2 transition-all ${
                  difficulty === diff.value
                    ? 'border-white bg-white/10 scale-105'
                    : 'border-white/20 hover:border-white/40 hover:bg-white/5'
                }`}
              >
                <div className="text-center">
                  <div className="text-3xl mb-2">{diff.icon}</div>
                  <div className="font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
                    {diff.label}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {diff.description}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Info Banner */}
        <div className="p-4 rounded-xl" style={{ background: 'var(--info-bg, rgba(59, 130, 246, 0.1))' }}>
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: 'var(--info, #3b82f6)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="flex-1">
              <p className="text-sm font-medium mb-1" style={{ color: 'var(--info, #3b82f6)' }}>
                Practice Mode
              </p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Free play games don't require USDC stakes and won't count toward your competitive stats.
                This is your training ground to master strategies and improve your skills!
              </p>
            </div>
          </div>
        </div>

        {/* Start Game Button */}
        <button
          onClick={handleCreateGame}
          disabled={isCreating || !isConnected}
          className="btn-primary w-full py-4 text-base sm:text-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isCreating ? (
            <div className="flex items-center justify-center gap-2">
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              <span>Starting Game...</span>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Start Practice Game</span>
            </div>
          )}
        </button>
      </div>
    </div>
  );
}
