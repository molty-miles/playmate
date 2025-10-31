"use client";

import { useEffect, useState } from "react";
import { AIDifficulty, GameMode, MatchmakingType, RuleType } from "@onchain-checkers/shared-types";

import { useExistingSocket } from "@/lib/useSocket";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { Sparkles } from "lucide-react";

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
    color: "#3B82F6",
    bgGradient: "linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)",
  },
  {
    value: AIDifficulty.MEDIUM,
    label: "Medium",
    description: "A balanced challenge.",
    color: "#FBBF24",
    bgGradient: "linear-gradient(135deg, #FBBF24 0%, #F59E0B 100%)",
  },
  {
    value: AIDifficulty.HARD,
    label: "Hard",
    description: "Test yourself against our toughest AI.",
    color: "#EF4444",
    bgGradient: "linear-gradient(135deg, #EF4444 0%, #DC2626 100%)",
  },
];

const difficultyToSliderValue = (difficulty: AIDifficulty): number => {
  switch (difficulty) {
    case AIDifficulty.EASY:
      return 0;
    case AIDifficulty.MEDIUM:
      return 50;
    case AIDifficulty.HARD:
      return 100;
    default:
      return 50;
  }
};

const sliderValueToDifficulty = (value: number): AIDifficulty => {
  if (value < 33) return AIDifficulty.EASY;
  if (value < 67) return AIDifficulty.MEDIUM;
  return AIDifficulty.HARD;
};

export function FreePlayLobby({ onGameCreated }: FreePlayLobbyProps) {
  const { socket, isConnected } = useExistingSocket();
  const [ruleType, setRuleType] = useState<RuleType>(RuleType.AMERICAN);
  const [difficulty, setDifficulty] = useState<AIDifficulty>(AIDifficulty.MEDIUM);
  const [sliderValue, setSliderValue] = useState<number[]>([difficultyToSliderValue(AIDifficulty.MEDIUM)]);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeDifficulty = DIFFICULTY_OPTIONS.find((option) => option.value === difficulty);

  const handleSliderChange = (value: number[]) => {
    setSliderValue(value);
    const newDifficulty = sliderValueToDifficulty(value[0]);
    setDifficulty(newDifficulty);
  };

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

          <div className="space-y-4">
            <Label>AI difficulty</Label>
            <div 
              className="rounded-2xl border border-base-content/10 p-6"
              style={{ 
                background: activeDifficulty?.bgGradient || "var(--card-bg)",
                transition: "all 0.3s ease"
              }}
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-lg font-bold text-white">{activeDifficulty?.label}</p>
                  <p className="text-sm text-white/80">{activeDifficulty?.description}</p>
                </div>
                <div 
                  className="w-12 h-12 rounded-full flex items-center justify-center"
                  style={{ background: "rgba(255, 255, 255, 0.2)" }}
                >
                  <Sparkles className="h-6 w-6 text-white" />
                </div>
              </div>
              <Slider
                value={sliderValue}
                onValueChange={handleSliderChange}
                max={100}
                step={1}
                className="w-full"
              />
              <div className="flex justify-between mt-3 text-xs text-white/70">
                <span>Easy</span>
                <span>Medium</span>
                <span>Hard</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-base-content/10 bg-base-100/20 p-4 text-sm text-base-content/70">
            Games in practice mode are private and free to play. Moves are still validated using the same engine as ranked matches so you can experiment safely.
          </div>

          <Button
            type="button"
            variant="success"
            size="lg"
            className="w-full"
            disabled={!isConnected || isCreating}
            onClick={handleCreateGame}
          >
            {isCreating ? "Setting up..." : "Start practice"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
