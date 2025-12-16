"use client";

import { useMemo, useState } from "react";
import { AIDifficulty, GameMode, MatchmakingType, RuleType } from "@onchain-checkers/shared-types";

import { useExistingSocket } from "@/lib/useSocket";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
    label: "Easy",
    description: "Great for learning.",
    selectedClass:
      "bg-gradient-to-b from-green-500 to-green-600 text-white shadow-[0_14px_34px_rgba(34,197,94,0.35)] ring-1 ring-white/10",
    accentClass: "text-green-600 dark:text-green-400",
    accentSurfaceClass: "border-green-500/30 bg-green-500/10",
    icon: "🟢",
  },
  {
    value: AIDifficulty.MEDIUM,
    label: "Medium",
    description: "A balanced challenge.",
    selectedClass:
      "bg-gradient-to-b from-orange-500 to-orange-600 text-white shadow-[0_14px_34px_rgba(249,115,22,0.35)] ring-1 ring-white/10",
    accentClass: "text-orange-600 dark:text-orange-400",
    accentSurfaceClass: "border-orange-500/30 bg-orange-500/10",
    icon: "🟠",
  },
  {
    value: AIDifficulty.HARD,
    label: "Hard",
    description: "Test yourself against our toughest AI.",
    selectedClass:
      "bg-gradient-to-b from-red-500 to-red-600 text-white shadow-[0_16px_40px_rgba(239,68,68,0.45)] ring-1 ring-white/10",
    accentClass: "text-red-600 dark:text-red-400",
    accentSurfaceClass: "border-red-500/30 bg-red-500/10",
    icon: "🔴",
  },
];

export function PracticeSetupCard({ game, onGameChange, onGameCreated }: PracticeSetupCardProps) {
  const { socket, isConnected } = useExistingSocket();
  const [ruleType, setRuleType] = useState<RuleType>(RuleType.AMERICAN);
  const [difficulty, setDifficulty] = useState<AIDifficulty>(AIDifficulty.HARD);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeDifficulty = useMemo(
    () => DIFFICULTY_OPTIONS.find((option) => option.value === difficulty),
    [difficulty]
  );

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
    <div className="mx-auto w-full max-w-xl">
      <Card>
        <CardHeader className="space-y-4">
          <div className="space-y-1">
            <CardTitle className="text-2xl">Match setup</CardTitle>
            <CardDescription>Pick a game, choose settings, and start instantly.</CardDescription>
          </div>

          <div className="rounded-2xl border border-[color:var(--card-border)] bg-[color:var(--surface-muted)]/60 p-1.5">
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => onGameChange("checkers")}
                className={cn(
                  "inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-all duration-200",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--surface-base)]",
                  game === "checkers"
                    ? "bg-[color:var(--card-bg)] text-[color:var(--text-primary)] shadow-[0_6px_18px_rgba(0,0,0,0.12)]"
                    : "text-[color:var(--text-secondary)] hover:bg-[color:var(--card-bg)]/40 hover:text-[color:var(--text-primary)]"
                )}
                aria-pressed={game === "checkers"}
              >
                <span aria-hidden>⚫</span>
                <span>Checkers</span>
              </button>
              <button
                type="button"
                onClick={() => onGameChange("chess")}
                className={cn(
                  "inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-all duration-200",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--surface-base)]",
                  game === "chess"
                    ? "bg-[color:var(--card-bg)] text-[color:var(--text-primary)] shadow-[0_6px_18px_rgba(0,0,0,0.12)]"
                    : "text-[color:var(--text-secondary)] hover:bg-[color:var(--card-bg)]/40 hover:text-[color:var(--text-primary)]"
                )}
                aria-pressed={game === "chess"}
              >
                <span aria-hidden>♟️</span>
                <span>Chess</span>
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {error && (
            <div className="rounded-2xl border border-error/60 bg-error/5 px-4 py-3 text-sm font-medium text-error">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label>Game rules</Label>
            {game === "checkers" ? (
              <Select value={ruleType} onValueChange={(value) => setRuleType(value as RuleType)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select rule set" />
                </SelectTrigger>
                <SelectContent>
                  {CHECKERS_RULE_OPTIONS.map((rule) => (
                    <SelectItem key={rule.value} value={rule.value}>
                      <div className="flex flex-col gap-1 text-left">
                        <span className="text-sm font-semibold text-[color:var(--text-primary)]">
                          <span className="mr-2" role="img" aria-hidden>
                            {rule.flag}
                          </span>
                          {rule.name}
                        </span>
                        <span className="text-xs text-[color:var(--text-muted)]">{rule.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <div
                className={cn(
                  "flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-[color:var(--card-border)] bg-[color:var(--surface-elevated)] px-4 text-sm font-medium",
                  "text-[color:var(--text-primary)] opacity-70"
                )}
                aria-disabled
              >
                <div className="flex items-center gap-2">
                  <span aria-hidden>📘</span>
                  <span>Standard FIDE rules</span>
                </div>
                <span className="text-xs text-[color:var(--text-muted)]">Locked</span>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <Label>AI difficulty</Label>
            <div className="rounded-2xl border border-[color:var(--card-border)] bg-[color:var(--surface-muted)]/60 p-1.5">
              <div className="grid grid-cols-3 gap-1">
                {DIFFICULTY_OPTIONS.map((option) => {
                  const isSelected = option.value === difficulty;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setDifficulty(option.value)}
                      className={cn(
                        "inline-flex items-center justify-center rounded-xl px-3 py-2 text-sm font-semibold transition-all duration-200",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--surface-base)]",
                        isSelected
                          ? cn(option.selectedClass, "-translate-y-0.5 shadow-xl")
                          : "bg-[color:var(--surface-muted)]/50 text-[color:var(--text-secondary)] shadow-inner hover:bg-[color:var(--surface-muted)]/80 hover:text-[color:var(--text-primary)]"
                      )}
                      aria-pressed={isSelected}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeDifficulty?.description && (
              <div
                className={cn(
                  "flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold",
                  activeDifficulty.accentSurfaceClass,
                  activeDifficulty.accentClass
                )}
              >
                <span aria-hidden>{activeDifficulty.icon}</span>
                <span>{activeDifficulty.description}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isConnected && (
              <span
                className="flex h-2 w-2 rounded-full bg-yellow-400 animate-pulse"
                title="Connecting to server..."
              />
            )}
            <Button
              type="button"
              variant="success"
              size="lg"
              className="flex-1"
              disabled={!isConnected || isCreating}
              onClick={handleCreateGame}
            >
              {isCreating ? "Setting up..." : "Start"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
