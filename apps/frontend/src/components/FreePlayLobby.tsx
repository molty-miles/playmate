"use client";

import { useState } from "react";
import { RuleType, AIDifficulty, GameMode, MatchmakingType } from "@onchain-checkers/shared-types";
import { useExistingSocket } from "../lib/useSocket";

interface FreePlayLobbyProps {
  onGameCreated: (gameId: string) => void;
}

const RULE_OPTIONS = [
  { value: RuleType.INTERNATIONAL, name: "International", flag: "🌍", description: "10x10 board, flying kings" },
  { value: RuleType.AMERICAN, name: "American", flag: "🇺🇸", description: "8x8 board, kings move one space" },
  { value: RuleType.FRENCH, name: "French", flag: "🇫🇷", description: "10x10 board, French rules" },
  { value: RuleType.BRAZILIAN, name: "Brazilian", flag: "🇧🇷", description: "8x8 board, Brazilian draughts" },
  { value: RuleType.TURKISH, name: "Turkish", flag: "🇹🇷", description: "8x8 board, Turkish dama" },
  { value: RuleType.RUSSIAN, name: "Russian", flag: "🇷🇺", description: "8x8 board, Russian shashki" },
];

const DIFFICULTY_OPTIONS = [
  {
    value: AIDifficulty.EASY,
    label: "Easy",
    description: "Perfect for beginners",
    color: "#3B82F6",
    bgColor: "rgba(59, 130, 246, 0.1)",
    borderColor: "rgba(59, 130, 246, 0.3)",
  },
  {
    value: AIDifficulty.MEDIUM,
    label: "Medium",
    description: "Balanced challenge",
    color: "#FBBF24",
    bgColor: "rgba(251, 191, 36, 0.1)",
    borderColor: "rgba(251, 191, 36, 0.3)",
  },
  {
    value: AIDifficulty.HARD,
    label: "Hard",
    description: "Expert level AI",
    color: "#EF4444",
    bgColor: "rgba(239, 68, 68, 0.1)",
    borderColor: "rgba(239, 68, 68, 0.3)",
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
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-display font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
          Practice Mode
        </h1>
        <p className="text-xs sm:text-sm md:text-base" style={{ color: 'var(--text-secondary)' }}>
          Practice your skills against AI opponents. No stakes, no rewards - just pure gameplay!
        </p>
      </div>

      {/* Error Display */}
      {error && (
        <div className="glass rounded-xl p-3 sm:p-4 border-2" style={{ borderColor: 'var(--error)' }}>
          <div className="flex items-center gap-2 sm:gap-3">
            <svg className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" style={{ color: 'var(--error)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--error)' }}>{error}</p>
          </div>
        </div>
      )}

      <div className="glass rounded-xl sm:rounded-2xl p-4 sm:p-5 md:p-6 space-y-5 sm:space-y-6">
        {/* Rule Type Selection - Dropdown */}
        <div>
          <label className="block text-xs sm:text-sm font-medium mb-2"
            style={{ color: 'var(--text-secondary)' }}>
            Game Rules
          </label>
          <div className="relative">
            <select
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as RuleType)}
              className="w-full px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl font-medium text-sm sm:text-base focus:outline-none focus:ring-2 transition-all appearance-none cursor-pointer"
              style={{
                background: 'var(--card-bg)',
                color: 'var(--text-primary)',
                border: '1px solid var(--card-border)',
              }}
            >
              {RULE_OPTIONS.map((rule) => (
                <option key={rule.value} value={rule.value} style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}>
                  {rule.flag} {rule.name}
                </option>
              ))}
            </select>
            <div className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 pointer-events-none">
              <svg className="w-4 h-4 sm:w-5 sm:h-5" style={{ color: 'var(--text-secondary)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </div>

        {/* Difficulty Selection - Slabs */}
        <div>
          <label className="block text-xs sm:text-sm font-medium mb-2"
            style={{ color: 'var(--text-secondary)' }}>
            AI Difficulty Level
          </label>
          <div className="space-y-2 sm:space-y-3">
            {DIFFICULTY_OPTIONS.map((diff) => (
              <button
                key={diff.value}
                onClick={() => setDifficulty(diff.value)}
                className={`w-full p-3 sm:p-4 rounded-xl border-2 transition-all ${
                  difficulty === diff.value
                    ? 'ring-2'
                    : 'hover:opacity-80'
                }`}
                style={{
                  backgroundColor: difficulty === diff.value ? diff.bgColor : 'transparent',
                  borderColor: difficulty === diff.value ? diff.color : diff.borderColor,
                  ...(difficulty === diff.value && { boxShadow: `0 0 0 2px ${diff.color}40` })
                }}
              >
                <div className="flex items-center gap-3 sm:gap-4">
                  <div 
                    className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ 
                      backgroundColor: diff.color,
                      boxShadow: `0 4px 6px -1px ${diff.color}40`
                    }}
                  >
                    <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-white/90"></div>
                  </div>
                  <div className="flex-1 text-left">
                    <div 
                      className="font-semibold text-sm sm:text-base mb-0.5"
                      style={{ color: difficulty === diff.value ? diff.color : 'var(--text-primary)' }}
                    >
                      {diff.label}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {diff.description}
                    </div>
                  </div>
                  {difficulty === diff.value && (
                    <svg 
                      className="w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0" 
                      style={{ color: diff.color }} 
                      fill="currentColor" 
                      viewBox="0 0 20 20"
                    >
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Info Banner */}
        <div className="p-3 sm:p-4 rounded-xl" style={{ background: 'var(--info-bg, rgba(59, 130, 246, 0.1))' }}>
          <div className="flex items-start gap-2 sm:gap-3">
            <svg className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0 mt-0.5" style={{ color: 'var(--info, #3b82f6)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="flex-1">
              <p className="text-xs sm:text-sm font-medium mb-1" style={{ color: 'var(--info, #3b82f6)' }}>
                Practice Mode
              </p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Free play games don't require USDC stakes and won't count toward your competitive stats.
                This is your training ground to master strategies and improve your skills!
              </p>
            </div>
          </div>
        </div>

        {/* Play Button */}
        <button
          onClick={handleCreateGame}
          disabled={isCreating || !isConnected}
          className="btn-primary w-full py-3 sm:py-4 rounded-xl text-sm sm:text-base md:text-lg font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-all"
        >
          {isCreating ? (
            <div className="flex items-center justify-center gap-2">
              <div className="w-4 h-4 sm:w-5 sm:h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              <span>Starting Game...</span>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2">
              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Play Now</span>
            </div>
          )}
        </button>
      </div>
    </div>
  );
}
