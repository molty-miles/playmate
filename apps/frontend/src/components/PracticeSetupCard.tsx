"use client";

import { useState } from "react";
import { AIDifficulty, GameMode, MatchmakingType, RuleType } from "@playmate/shared-types";

import { useExistingSocket } from "@/lib/useSocket";
import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type PracticeGame = "checkers" | "chess";

interface PracticeSetupCardProps {
  game: PracticeGame;
  onGameChange: (game: PracticeGame) => void;
  onGameCreated: (gameId: string) => void;
}

const CHECKERS_RULE_OPTIONS = [
  { value: RuleType.INTERNATIONAL, name: "International", flag: "🌍", description: "10×10 board · flying kings" },
  { value: RuleType.AMERICAN, name: "American", flag: "🇺🇸", description: "Classic 8×8 checkers" },
  { value: RuleType.FRENCH, name: "French", flag: "🇫🇷", description: "10×10 board · French rules" },
  { value: RuleType.BRAZILIAN, name: "Brazilian", flag: "🇧🇷", description: "8×8 board · Brazilian draughts" },
  { value: RuleType.TURKISH, name: "Turkish", flag: "🇹🇷", description: "Horizontal & vertical moves" },
  { value: RuleType.RUSSIAN, name: "Russian", flag: "🇷🇺", description: "8×8 board · shashki rules" },
];

const DIFFICULTY_OPTIONS = [
  {
    value: AIDifficulty.EASY,
    label: "EASY",
    description: "Great for learning.",
  },
  {
    value: AIDifficulty.MEDIUM,
    label: "MEDIUM",
    description: "A balanced challenge.",
  },
  {
    value: AIDifficulty.HARD,
    label: "HARD",
    description: "Test yourself against our toughest AI.",
  },
];

export function PracticeSetupCard({ game, onGameChange, onGameCreated }: PracticeSetupCardProps) {
  const { socket, isConnected } = useExistingSocket();
  const [ruleType, setRuleType] = useState<RuleType>(RuleType.AMERICAN);
  const [difficulty, setDifficulty] = useState<AIDifficulty>(AIDifficulty.HARD);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateGame = () => {
    if (!socket) {
      setError("Connection not initialized. Please refresh the page.");
      return;
    }

    if (!isConnected) {
      setError("Connecting to server... Please wait a moment and try again.");
      return;
    }

    setIsCreating(true);
    setError(null);

    const resolvedRuleType = game === "chess" ? RuleType.CHESS_STANDARD : ruleType;

    socket.emit("create_game", {
      rule_type: resolvedRuleType,
      stake: "0",
      matchmaking_type: MatchmakingType.AUTO,
      game_mode: GameMode.FREE_PLAY,
      ai_difficulty: difficulty,
    });

    socket.once("game_created", (createdGame) => {
      setIsCreating(false);
      onGameCreated(createdGame.id);
    });

    socket.once("error", (err) => {
      setIsCreating(false);
      setError(err.message || "Failed to create game. Please try again.");
    });

    const timeoutId = setTimeout(() => {
      setIsCreating(false);
      setError("Server took too long to respond. Please try again.");
    }, 10000);

    socket.once("game_created", () => clearTimeout(timeoutId));
  };

  return (
    <div className="mx-auto w-full max-w-xl space-y-6">
      
      {error && (
        <div className="border-2 border-red-500 bg-red-100 px-4 py-3 text-sm font-bold text-red-700">
          {error}
        </div>
      )}

      <div className="space-y-2">
        <Label className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black">Game rules</Label>
        {game === "checkers" ? (
          <Select value={ruleType} onValueChange={(value) => setRuleType(value as RuleType)}>
            <SelectTrigger className="h-12 w-full border-2 border-neo-black bg-neo-white font-mono rounded-none focus:ring-0">
              <SelectValue placeholder="Select rule set" />
            </SelectTrigger>
            <SelectContent className="border-2 border-neo-black bg-neo-white rounded-none shadow-neo">
              {CHECKERS_RULE_OPTIONS.map((rule) => (
                <SelectItem key={rule.value} value={rule.value} className="font-mono focus:bg-neo-black focus:text-neo-white rounded-none cursor-pointer p-2">
                  <div className="flex flex-col gap-1 text-left">
                    <span className="text-sm font-bold uppercase">
                      <span className="mr-2" role="img" aria-hidden>
                        {rule.flag}
                      </span>
                      {rule.name}
                    </span>
                    <span className="text-xs">{rule.description}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <div className="flex h-12 w-full items-center justify-between gap-2 border-2 border-neo-black bg-gray-100 px-4 text-sm font-mono opacity-70">
            <div className="flex items-center gap-2">
              <span aria-hidden>📘</span>
              <span className="uppercase font-bold">Standard FIDE rules</span>
            </div>
            <span className="text-xs uppercase">Locked</span>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <Label className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black">AI difficulty</Label>
        <div className="grid grid-cols-3 gap-2">
          {DIFFICULTY_OPTIONS.map((option) => {
            const isSelected = option.value === difficulty;
            return (
              <BrutalistButton
                key={option.value}
                active={isSelected}
                onClick={() => setDifficulty(option.value)}
                className="h-12 text-xs"
              >
                {option.label}
              </BrutalistButton>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-2 pt-4">
        {!isConnected && (
          <span
            className="flex h-3 w-3 rounded-full bg-yellow-400 animate-pulse border border-black"
            title="Connecting to server..."
          />
        )}
        <BrutalistButton
          className="flex-1 h-14 text-lg bg-[var(--brown-primary)] text-white border-neo-black hover:bg-[var(--brown-hover)] disabled:opacity-50"
          disabled={!isConnected || isCreating}
          onClick={handleCreateGame}
        >
          {isCreating ? "INITIALIZING..." : "START MATCH"}
        </BrutalistButton>
      </div>
    </div>
  );
}
