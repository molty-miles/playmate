"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { MatchmakingType, RuleType } from "@playmate/shared-types";

import { useExistingSocket } from "@/lib/useSocket";
import { InviteCodeDisplay } from "./InviteCodeDisplay";
import { Button } from "@/components/ui/button";
import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { BrutalistInput } from "@/components/ui/neo/BrutalistInput";
import { cn } from "@/lib/utils";
import { Crown, Users, UserPlus, Loader2, DollarSign } from "lucide-react";

interface ChessLobbyProps {
  onGameCreated: (gameId: string) => void;
  onGameJoined: (gameId: string) => void;
}

const QUICK_STAKES = [5, 10, 25, 50];

export function ChessLobby({ onGameCreated, onGameJoined }: ChessLobbyProps) {
  const { socket, isConnected } = useExistingSocket();
  const socketRef = useRef(socket);
  const [stake, setStake] = useState("10");
  const [isCustomStake, setIsCustomStake] = useState(false);
  const [matchmakingType, setMatchmakingType] = useState<MatchmakingType>(MatchmakingType.AUTO);
  const [inviteCode, setInviteCode] = useState("");
  const [error, setError] = useState<string>("");
  const [createdGame, setCreatedGame] = useState<{ id: string; invite_code?: string } | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);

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

  // Update socket ref when socket changes
  useEffect(() => {
    socketRef.current = socket;
  }, [socket]);

  useEffect(() => {
    const currentSocket = socketRef.current;
    if (!currentSocket || !isConnected) return;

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

    currentSocket.on("game_created", handleGameCreated);
    currentSocket.on("game_matched", handleGameMatched);
    currentSocket.on("error", handleSocketError);

    return () => {
      currentSocket.off("game_created", handleGameCreated);
      currentSocket.off("game_matched", handleGameMatched);
      currentSocket.off("error", handleSocketError);
    };
  }, [isConnected, onGameCreated, onGameJoined]);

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
    <div className="space-y-6 p-2">
      {error && (
        <div className="border-2 border-red-500 bg-red-100 p-3 text-sm font-bold text-red-700">
          ERROR: {error}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center gap-3 border-b-2 border-neo-black pb-4">
        <div className="flex h-10 w-10 items-center justify-center border-2 border-neo-black bg-neo-black text-neo-white">
            <Crown className="h-5 w-5" />
        </div>
        <div>
            <h3 className="font-mono text-sm font-bold uppercase tracking-wider text-neo-black">Match Configuration</h3>
            <p className="font-mono text-xs text-gray-600">Standard Chess • FIDE Rules</p>
        </div>
      </div>

      {/* Stake */}
      <div className="space-y-3">
        <label className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black">
          Stake (USDC)
        </label>
        <div className="flex flex-wrap gap-2">
          {QUICK_STAKES.map((amount) => {
            const isSelected = !isCustomStake && parseFloat(stake) === amount;
            return (
              <BrutalistButton
                key={amount}
                active={isSelected}
                onClick={() => {
                  setStake(amount.toString());
                  setIsCustomStake(false);
                }}
                className="h-10 px-4 min-w-[60px]"
              >
                ${amount}
              </BrutalistButton>
            );
          })}
        </div>
        <div className="relative">
           <BrutalistInput 
                type="number"
                value={isCustomStake ? stake : ""}
                onChange={(e) => {
                  setStake(e.target.value);
                  setIsCustomStake(true);
                }}
                placeholder="CUSTOM AMOUNT"
                className="pl-10"
           />
           <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white" />
        </div>
      </div>

      {/* Matchmaking Tabs */}
      <div className="space-y-3">
        <label className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black">
          Matchmaking
        </label>
        <div className="flex gap-2">
          <BrutalistButton
            active={matchmakingType === MatchmakingType.AUTO}
            onClick={() => setMatchmakingType(MatchmakingType.AUTO)}
            className="flex-1 gap-2"
          >
            <Users className="h-4 w-4" />
            <span>Auto</span>
          </BrutalistButton>
          <BrutalistButton
            active={matchmakingType === MatchmakingType.INVITE}
            onClick={() => setMatchmakingType(MatchmakingType.INVITE)}
            className="flex-1 gap-2"
          >
            <UserPlus className="h-4 w-4" />
            <span>Invite</span>
          </BrutalistButton>
        </div>
      </div>

      {/* Actions */}
      {matchmakingType === MatchmakingType.INVITE && (
        <div className="space-y-3 pt-4 border-t-2 border-neo-black border-dashed">
          <label className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black">
            Invite Code
          </label>
          {!createdGame ? (
            <BrutalistButton
              onClick={handleCreateGame}
              disabled={isCreating || !isConnected}
              className="w-full h-14 text-lg bg-neo-black text-neo-white hover:bg-gray-800"
            >
              {isCreating ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  CREATING...
                </>
              ) : (
                "CREATE INVITE"
              )}
            </BrutalistButton>
          ) : (
            <InviteCodeDisplay inviteCode={createdGame.invite_code!} />
          )}
        </div>
      )}

      {matchmakingType === MatchmakingType.AUTO && (
        <BrutalistButton
          onClick={handleCreateGame}
          disabled={isCreating || !isConnected}
          className="w-full h-14 mt-4 text-lg bg-[var(--success)] text-white border-[#15803d] hover:bg-[#15803d]"
        >
          {isCreating ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              SEARCHING...
            </>
          ) : (
            "FIND OPPONENT"
          )}
        </BrutalistButton>
      )}

      {/* Join Section */}
      <div className="mt-8 pt-6 border-t-4 border-double border-neo-black">
        <label className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black mb-2 block">
          Join Existing Match
        </label>
        <div className="flex gap-2">
          <BrutalistInput
            type="text"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value.toUpperCase().slice(0, 8))}
            placeholder="ENTER CODE"
            maxLength={8}
            className="text-center tracking-widest uppercase"
          />
          <BrutalistButton
            onClick={handleJoinWithCode}
            disabled={isJoining || inviteCode.length !== 8 || !isConnected}
            className="w-24 bg-neo-white"
          >
            {isJoining ? <Loader2 className="h-5 w-5 animate-spin" /> : "JOIN"}
          </BrutalistButton>
        </div>
      </div>
    </div>
  );
}
