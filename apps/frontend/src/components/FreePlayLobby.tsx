"use client";

import { useEffect, useRef, useState } from "react";
import { AIDifficulty, GameMode, MatchmakingType, RuleType } from "@onchain-checkers/shared-types";

import { useExistingSocket } from "@/lib/useSocket";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Check, Sparkles } from "lucide-react";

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
  const [fabOpen, setFabOpen] = useState(false);
  const fabRef = useRef<HTMLDivElement>(null);

  const activeDifficulty = DIFFICULTY_OPTIONS.find((option) => option.value === difficulty);

  useEffect(() => {
    if (!fabOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!fabRef.current) return;
      if (!fabRef.current.contains(event.target as Node)) {
        setFabOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFabOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [fabOpen]);

  const handleCreateGame = () => {
    if (!socket || !isConnected) {
      setError("Not connected to server");
      return;
    }

    setFabOpen(false);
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

  const handleDifficultySelect = (value: AIDifficulty) => {
    setDifficulty(value);
    setFabOpen(false);
  };

  const toggleFab = () => {
    setFabOpen((previous) => !previous);
  };

  return (
    <div className="relative space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-3xl font-display font-semibold text-base-content">Practice mode</h1>
        <p className="text-sm text-base-content/70">Hone your strategy against our AI without staking USDC.</p>
      </div>

      {error && (
        <Card className="border border-error/60">
          <CardContent className="py-4 text-sm font-medium text-error">{error}</CardContent>
        </Card>
      )}

      <Card className="border border-base-content/10">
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
                      <span className="text-sm font-semibold text-base-content">
                        <span className="mr-2" role="img" aria-hidden>
                          {rule.flag}
                        </span>
                        {rule.name}
                      </span>
                      <span className="text-xs text-base-content/60">{rule.description}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-2xl border border-base-content/10 bg-base-100/30 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-base-content">AI difficulty</p>
                <p className="text-xs text-base-content/60">
                  {activeDifficulty?.label} · {activeDifficulty?.description}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setFabOpen(true)}>
                Adjust
              </Button>
            </div>
            <p className="mt-3 text-xs text-base-content/60">
              Use the floating Practice Actions button to switch difficulty or start a match without leaving this page.
            </p>
          </div>

          <div className="rounded-2xl border border-base-content/10 bg-base-100/20 p-4 text-sm text-base-content/70">
            Games in practice mode are private and free to play. Moves are still validated using the same engine as ranked matches so you can experiment safely.
          </div>

          <p className="text-xs text-base-content/60">
            Ready when you are! Tap the Practice Actions button to launch a game whenever you feel prepared.
          </p>
        </CardContent>
      </Card>

      <div
        ref={fabRef}
        className={cn(
          "dropdown dropdown-top dropdown-end fixed right-4 bottom-24 z-50 md:right-10 md:bottom-12",
          fabOpen && "dropdown-open"
        )}
      >
        <Button
          type="button"
          variant="primary"
          size="lg"
          className="btn-circle shadow-2xl"
          aria-haspopup="true"
          aria-expanded={fabOpen}
          aria-controls="practice-fab-menu"
          onClick={toggleFab}
        >
          <Sparkles className="h-6 w-6" />
        </Button>
        <div
          id="practice-fab-menu"
          role="menu"
          className="dropdown-content w-72 rounded-2xl border border-base-content/20 bg-base-200/95 p-4 shadow-2xl backdrop-blur"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-base-content">Practice actions</p>
            <span className="badge badge-outline text-xs uppercase">AI</span>
          </div>

          <div className="mt-3 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-base-content/60">AI difficulty</p>
            <div className="space-y-2">
              {DIFFICULTY_OPTIONS.map((option) => {
                const isActive = option.value === difficulty;
                return (
                  <div key={option.value} className="space-y-1">
                    <Button
                      type="button"
                      variant={isActive ? "primary" : "ghost"}
                      size="sm"
                      className={cn(
                        "w-full justify-between",
                        isActive && "shadow-lg"
                      )}
                      style={
                        isActive
                          ? {
                              boxShadow: `0 12px 24px -16px ${option.accent}`,
                            }
                          : undefined
                      }
                      role="menuitemradio"
                      aria-checked={isActive}
                      onClick={() => handleDifficultySelect(option.value)}
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        {option.label}
                      </span>
                      {isActive && <Check className="h-4 w-4" />}
                    </Button>
                    <p className="pl-1 text-xs text-base-content/60">{option.description}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="divider my-4" />

          <Button
            type="button"
            variant="success"
            className="w-full"
            disabled={!isConnected || isCreating}
            onClick={handleCreateGame}
            role="menuitem"
          >
            {isCreating ? "Setting up..." : "Start practice"}
          </Button>
        </div>
      </div>
    </div>
  );
}
