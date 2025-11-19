"use client";

import { useEffect, useState, useCallback } from "react";
import { MatchmakingType, RuleType } from "@onchain-checkers/shared-types";

import { useExistingSocket } from "@/lib/useSocket";
import { InviteCodeDisplay } from "./InviteCodeDisplay";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Crown, Users, UserPlus, Loader2 } from "lucide-react";

interface ChessLobbyProps {
  onGameCreated: (gameId: string) => void;
  onGameJoined: (gameId: string) => void;
}

const QUICK_STAKES = [5, 10, 25, 50];

const SOLID_SELECTED_BUTTON_CLASSES =
  "border-transparent bg-[color:var(--success)] text-white !shadow-md hover:brightness-105 hover:!shadow-lg focus-visible:ring-[color:var(--success)]";

export function ChessLobby({ onGameCreated, onGameJoined }: ChessLobbyProps) {
  const { socket, isConnected } = useExistingSocket();
  const [stake, setStake] = useState("10");
  const [isCustomStake, setIsCustomStake] = useState(false);
  const [matchmakingType, setMatchmakingType] = useState<MatchmakingType>(MatchmakingType.AUTO);
  const [inviteCode, setInviteCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState<string>("");
  const [createdGame, setCreatedGame] = useState<{ id: string; invite_code?: string } | null>(null);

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

  useEffect(() => {
    if (matchmakingType !== MatchmakingType.INVITE && createdGame) {
      setCreatedGame(null);
    }
  }, [matchmakingType, createdGame]);

  useEffect(() => {
    if (!socket) return;

    const handleGameCreated = (game: any) => {
      if (game.matchmaking_type === "invite" && game.invite_code) {
        setIsCreating(false);
        setCreatedGame({ id: game.id, invite_code: game.invite_code });
      }
    };

    const handleGameMatched = (game: any) => {
      setIsCreating(false);
      setIsJoining(false);
      onGameJoined(game.id);
    };

    const handleSocketError = (socketError: any) => {
      setError(socketError.message || "An error occurred");
      setIsCreating(false);
      setIsJoining(false);
    };

    socket.on("game_created", handleGameCreated);
    socket.on("game_matched", handleGameMatched);
    socket.on("error", handleSocketError);

    return () => {
      socket.off("game_created", handleGameCreated);
      socket.off("game_matched", handleGameMatched);
      socket.off("error", handleSocketError);
    };
  }, [socket, onGameCreated, onGameJoined]);

  const handleCreateGame = useCallback(() => {
    if (!socket) {
      setError("Connection not initialized. Please refresh the page.");
      return;
    }

    if (!isConnected) {
      setError("Connecting to server... Please wait a moment and try again.");
      return;
    }

    try {
      setError("");
      setIsCreating(true);

      const normalizedStake = Math.max(parseFloat(stake) || 0, 1);
      const stakeInSmallestUnit = (normalizedStake * 1_000_000).toString();

      console.log("♟️ Creating chess game with params:", {
        rule_type: RuleType.CHESS_STANDARD,
        stake: stakeInSmallestUnit,
        matchmaking_type: matchmakingType,
      });

      socket.emit("create_game", {
        rule_type: RuleType.CHESS_STANDARD,
        stake: stakeInSmallestUnit,
        matchmaking_type: matchmakingType,
      });

      const timeoutId = setTimeout(() => {
        setIsCreating(false);
        setError("Server took too long to respond. Please try again.");
      }, 10000);

      socket.once("game_created", () => clearTimeout(timeoutId));
      socket.once("error", () => clearTimeout(timeoutId));
    } catch (err) {
      console.error("Error creating chess game", err);
      setError("Failed to create game. Please try again.");
      setIsCreating(false);
    }
  }, [socket, isConnected, stake, matchmakingType]);

  const handleJoinWithCode = useCallback(() => {
    if (!socket) {
      setError("Connection not initialized. Please refresh the page.");
      return;
    }

    if (!isConnected) {
      setError("Connecting to server... Please wait a moment and try again.");
      return;
    }

    if (inviteCode.length !== 8) {
      setError("Invite code must be 8 characters");
      return;
    }

    try {
      setError("");
      setIsJoining(true);

      console.log("♟️ Joining chess game with invite code:", inviteCode);

      socket.emit("join_game", {
        invite_code: inviteCode,
      });

      const timeoutId = setTimeout(() => {
        setIsJoining(false);
        setError("Server took too long to respond. Please try again.");
      }, 10000);

      socket.once("game_matched", () => clearTimeout(timeoutId));
      socket.once("error", () => clearTimeout(timeoutId));
    } catch (err) {
      console.error("Error joining chess game", err);
      setError("Failed to join game. Please try again.");
      setIsJoining(false);
    }
  }, [socket, isConnected, inviteCode]);

  return (
    <div className="space-y-6">
      {error && (
        <Card className="border border-[var(--error)]/60">
          <CardContent className="flex items-center gap-3 py-4 text-sm font-medium text-white">
            <span className="flex h-2 w-2 rounded-full bg-red-400 animate-pulse" />
            {error}
          </CardContent>
        </Card>
      )}

      {/* Game Info */}
      <Card className="glass">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 shadow-lg">
              <Crown className="h-6 w-6 text-white" />
            </div>
            <div>
              <CardTitle className="text-xl">Standard Chess</CardTitle>
              <CardDescription>FIDE Rules • 8×8 Board</CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Stake Selection */}
      <Card className="glass">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Stake Amount</CardTitle>
          <CardDescription>Set your USDC wager for this match</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-4 gap-2">
            {QUICK_STAKES.map((amount) => (
              <Button
                key={amount}
                variant="outline"
                onClick={() => {
                  setStake(amount.toString());
                  setIsCustomStake(false);
                }}
                className={cn(
                  "font-bold text-base transition-all",
                  !isCustomStake && parseFloat(stake) === amount && SOLID_SELECTED_BUTTON_CLASSES
                )}
              >
                ${amount}
              </Button>
            ))}
          </div>

          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wider text-[color:var(--text-muted)]">
              Custom Amount
            </Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--text-muted)] font-medium">
                $
              </span>
              <Input
                type="number"
                value={isCustomStake ? stake : ""}
                onChange={(e) => {
                  setStake(e.target.value);
                  setIsCustomStake(true);
                }}
                placeholder="Enter amount"
                min="1"
                step="1"
                className="pl-7"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Opponent Selection */}
      <Card className="glass">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Find Opponent</CardTitle>
          <CardDescription>Choose how to match with your opponent</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              onClick={() => setMatchmakingType(MatchmakingType.AUTO)}
              className={cn(
                "h-auto flex-col gap-2 py-4 transition-all",
                matchmakingType === MatchmakingType.AUTO && SOLID_SELECTED_BUTTON_CLASSES
              )}
            >
              <Users className="h-5 w-5" />
              <span className="font-semibold">Auto Match</span>
              <span className="text-xs opacity-80">Find opponent automatically</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => setMatchmakingType(MatchmakingType.INVITE)}
              className={cn(
                "h-auto flex-col gap-2 py-4 transition-all",
                matchmakingType === MatchmakingType.INVITE && SOLID_SELECTED_BUTTON_CLASSES
              )}
            >
              <UserPlus className="h-5 w-5" />
              <span className="font-semibold">Invite Friend</span>
              <span className="text-xs opacity-80">Share code with friend</span>
            </Button>
          </div>

          {matchmakingType === MatchmakingType.AUTO && (
            <Button
              onClick={handleCreateGame}
              disabled={isCreating || !isConnected}
              className="w-full h-12 text-base font-bold bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700"
            >
              {isCreating ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Searching for opponent...
                </>
              ) : (
                "Find Match"
              )}
            </Button>
          )}

          {matchmakingType === MatchmakingType.INVITE && !createdGame && (
            <Button
              onClick={handleCreateGame}
              disabled={isCreating || !isConnected}
              className="w-full h-12 text-base font-bold bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700"
            >
              {isCreating ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Creating game...
                </>
              ) : (
                "Create Invite"
              )}
            </Button>
          )}

          {matchmakingType === MatchmakingType.INVITE && createdGame?.invite_code && (
            <InviteCodeDisplay inviteCode={createdGame.invite_code} />
          )}
        </CardContent>
      </Card>

      {/* Join with Invite Code */}
      <Card className="glass">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Join with Invite Code</CardTitle>
          <CardDescription>Enter a code to join a friend&apos;s game</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase().slice(0, 8))}
              placeholder="Enter 8-character code"
              maxLength={8}
              className="font-mono text-center tracking-widest uppercase"
            />
            <Button
              onClick={handleJoinWithCode}
              disabled={isJoining || inviteCode.length !== 8 || !isConnected}
              className="shrink-0"
            >
              {isJoining ? <Loader2 className="h-4 w-4 animate-spin" /> : "Join"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
