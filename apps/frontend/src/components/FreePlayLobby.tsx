"use client";

import { useState } from "react";
import { AIDifficulty, GameMode, MatchmakingType, RuleType } from "@onchain-checkers/shared-types";

import { useExistingSocket } from "@/lib/useSocket";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface FreePlayLobbyProps {
  onGameCreated: (gameId: string) => void;
}

const RULE_OPTIONS = [
  { value: RuleType.INTERNATIONAL, name: "International", flag: "🌍", description: "10x10 board with flying kings" },
  { value: RuleType.AMERICAN, name: "American", flag: "🇺🇸", description: "Classic 8x8 checkers" },
  { value: RuleType.FRENCH, name: "French", flag: "🇫🇷", description: "10x10 board, French rules" },
  { value: RuleType.BRAZILIAN, name: "Brazilian", flag: "🇧🇷", description: "8x8 board, Brazilian draughts" },
  { value: RuleType.TURKISH, name: "Turkish", flag: "🇹🇷", description: "Horizontal and vertical moves" },
  { value: RuleType.RUSSIAN, name: "Russian", flag: "🇷🇺", description: "8x8 board, shashki rules" },
];

const DIFFICULTY_OPTIONS = [
  {
    value: AIDifficulty.EASY,
    label: "Easy",
    description: "Great for learning the basics.",
    accent: "#3B82F6",
  },
  {
    value: AIDifficulty.MEDIUM,
    label: "Medium",
    description: "A balanced challenge.",
    accent: "#FBBF24",
  },
  {
    value: AIDifficulty.HARD,
    label: "Hard",
    description: "Test yourself against our toughest AI.",
    accent: "#EF4444",
  },
];

export function FreePlayLobby({ onGameCreated }: FreePlayLobbyProps) {
  const { socket, isConnected } = useExistingSocket();
  const [ruleType, setRuleType] = useState<RuleType>(RuleType.AMERICAN);
  const [difficulty, setDifficulty] = useState<AIDifficulty>(AIDifficulty.MEDIUM);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateGame = () => {
    if (!socket || !isConnected) {
      setError("Not connected to server");
      return;
    }

    setIsCreating(true);
    setError(null);

    socket.emit("create_game", {
      rule_type: ruleType,
      stake: "0",
      matchmaking_type: MatchmakingType.AUTO,
      game_mode: GameMode.FREE_PLAY,
      ai_difficulty: difficulty,
    });

    socket.once("game_created", (game) => {
      setIsCreating(false);
      onGameCreated(game.id);
    });

    socket.once("error", (err) => {
      setIsCreating(false);
      setError(err.message || "Failed to create game");
    });
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-display font-semibold text-white">Practice mode</h1>
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          Hone your strategy against our AI without staking USDC.
        </p>
      </div>

      {error && (
        <Card className="border border-[var(--error)]/60">
          <CardContent className="py-4 text-sm font-medium text-white">
            {error}
          </CardContent>
        </Card>
      )}

      <Card className="border border-[var(--glass-border)]">
        <CardHeader>
          <CardTitle>Set up your match</CardTitle>
          <CardDescription>Pick a ruleset and difficulty, then start playing instantly.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label>Game rules</Label>
            <Select value={ruleType} onValueChange={(value) => setRuleType(value as RuleType)}>
              <SelectTrigger>
                <SelectValue placeholder="Select rule set" />
              </SelectTrigger>
              <SelectContent>
                {RULE_OPTIONS.map((rule) => (
                  <SelectItem key={rule.value} value={rule.value}>
                    <div className="flex flex-col gap-1 text-left">
                      <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                        <span className="mr-2">{rule.flag}</span>
                        {rule.name}
                      </span>
                      <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
                        {rule.description}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>AI difficulty</Label>
            <div className="grid gap-3 sm:grid-cols-3">
              {DIFFICULTY_OPTIONS.map((option) => {
                const isActive = option.value === difficulty;
                return (
                  <Button
                    key={option.value}
                    type="button"
                    variant={isActive ? "glass" : "outline"}
                    className="flex flex-col items-start gap-1 p-4"
                    style={
                      isActive
                        ? {
                            boxShadow: `0 0 0 1px ${option.accent}40, 0 10px 30px -15px ${option.accent}`,
                          }
                        : undefined
                    }
                    onClick={() => setDifficulty(option.value)}
                  >
                    <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                      {option.label}
                    </span>
                    <span className="text-xs text-left" style={{ color: "var(--text-secondary)" }}>
                      {option.description}
                    </span>
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/10 p-4 text-sm" style={{ color: "var(--text-secondary)" }}>
            Games in practice mode are private and free to play. Moves are still validated using the same engine as ranked matches so you can experiment safely.
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Ready when you are! The game launches as soon as you click start.
            </span>
            <Button size="lg" onClick={handleCreateGame} disabled={!isConnected || isCreating}>
              {isCreating ? "Setting up..." : "Start practice"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
