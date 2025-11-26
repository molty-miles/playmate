"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { MatchmakingType, RuleType } from "@onchain-checkers/shared-types";
import { useCreateGame, useJoinGame, useTransactionConfirmation, ZERO_ADDRESS, parseUSDC } from "@/lib/contracts/useEscrowV4";
import { useUSDCApproval } from "@/lib/useUSDCApproval";
import { useExistingSocket } from "@/lib/useSocket";
import { InviteCodeDisplay } from "./InviteCodeDisplay";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Users, UserPlus, Loader2 } from "lucide-react";
import { useAccount } from "wagmi";

interface LobbyProps {
  onGameCreated: (gameId: string) => void;
  onGameJoined: (gameId: string) => void;
}

const RULE_OPTIONS = [
  { value: RuleType.INTERNATIONAL, name: "International", flag: "🌍" },
  { value: RuleType.AMERICAN, name: "American", flag: "🇺🇸" },
  { value: RuleType.FRENCH, name: "French", flag: "🇫🇷" },
  { value: RuleType.BRAZILIAN, name: "Brazilian", flag: "🇧🇷" },
  { value: RuleType.TURKISH, name: "Turkish", flag: "🇹🇷" },
  { value: RuleType.RUSSIAN, name: "Russian", flag: "🇷🇺" },
];

const QUICK_STAKES = [5, 10, 25, 50];

const SOLID_SELECTED_BUTTON_CLASSES =
  "border-transparent bg-[color:var(--success)] text-white !shadow-md hover:brightness-105 hover:!shadow-lg focus-visible:ring-[color:var(--success)]";

export function Lobby({ onGameCreated, onGameJoined }: LobbyProps) {
  const { socket, isConnected } = useExistingSocket();
  const socketRef = useRef(socket);
  const { address } = useAccount();

  const [ruleType, setRuleType] = useState<RuleType>(RuleType.INTERNATIONAL);
  const [stake, setStake] = useState("10");
  const [isCustomStake, setIsCustomStake] = useState(false);
  const [matchmakingType, setMatchmakingType] = useState<MatchmakingType>(MatchmakingType.AUTO);
  const [inviteCode, setInviteCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState<string>("");
  const [createdGame, setCreatedGame] = useState<{ id: string; invite_code?: string } | null>(null);

  // Join game state
  const [gameToJoin, setGameToJoin] = useState<any | null>(null);
  const [joinContractStep, setJoinContractStep] = useState<'idle' | 'fetching' | 'approving' | 'joining' | 'notifying'>('idle');
  const [joinStakeAmount, setJoinStakeAmount] = useState<number>(0);

  // USDC Approval hook for joining games
  const {
    needsApproval: needsJoinApproval,
    approve: approveJoin,
    isApproving: isApprovingJoin,
    isConfirming: isApprovingJoinConfirming,
    isApprovalConfirmed: isJoinApprovalConfirmed,
    refetchAllowance: refetchJoinAllowance,
  } = useUSDCApproval(joinStakeAmount);

  // Contract game joining hook
  const {
    joinGame: joinGameOnChain,
    hash: joinGameHash,
    isPending: isJoiningOnChain,
  } = useJoinGame();

  const {
    isLoading: isWaitingForJoin,
    isSuccess: isGameJoinedOnChain
  } = useTransactionConfirmation(joinGameHash);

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
      // Only clear isCreating for invite games - automatch games should wait for matching
      if (game.matchmaking_type === "invite" && game.invite_code) {
        setIsCreating(false);
        setCreatedGame({ id: game.id, invite_code: game.invite_code });
      }
      // For automatch games, keep isCreating true and show "Searching for opponent..." state
      // Don't navigate until game_matched event is received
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

  // Effect: After join approval confirmed, join game on contract
  useEffect(() => {
    if (isJoinApprovalConfirmed && joinContractStep === 'approving' && gameToJoin && address) {
      setJoinContractStep('joining');
      joinGameOnChain(BigInt(gameToJoin.contract_game_id));
    }
  }, [isJoinApprovalConfirmed, joinContractStep, gameToJoin, address, joinGameOnChain]);

  // Effect: After joined on-chain, notify backend
  useEffect(() => {
    if (isGameJoinedOnChain && joinContractStep === 'joining' && gameToJoin && socket) {
      setJoinContractStep('notifying');

      // SECURITY FIX: Store transaction hash in local storage for recovery
      if (joinGameHash) {
        try {
          localStorage.setItem(`join_tx_${gameToJoin.id}`, joinGameHash);
          localStorage.setItem(`join_tx_time_${gameToJoin.id}`, Date.now().toString());
        } catch (e) {
          console.warn('Failed to store transaction hash', e);
        }
      }

      // Notify backend that player joined (with tx hash for audit trail)
      socket.emit("join_game", {
        invite_code: inviteCode,
        contract_game_id: gameToJoin.contract_game_id,
        transaction_hash: joinGameHash, // Added for audit trail
      });

      // Timeout handler
      const timeoutId = setTimeout(() => {
        setIsJoining(false);
        setJoinContractStep('idle');
        setGameToJoin(null);
        setError("Server took too long to respond. Your on-chain join succeeded. Please refresh and try again.");
      }, 10000);

      socket.once("game_matched", () => {
        clearTimeout(timeoutId);
        setJoinContractStep('idle');
        setGameToJoin(null);
        // Clear stored transaction hash on success
        if (gameToJoin?.id) {
          try {
            localStorage.removeItem(`join_tx_${gameToJoin.id}`);
            localStorage.removeItem(`join_tx_time_${gameToJoin.id}`);
          } catch (e) {
            console.warn('Failed to clear transaction hash', e);
          }
        }
      });
      socket.once("error", () => {
        clearTimeout(timeoutId);
        setJoinContractStep('idle');
        setGameToJoin(null);
      });
    }
  }, [isGameJoinedOnChain, joinContractStep, gameToJoin, socket, inviteCode, joinGameHash]);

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

      console.log("🎮 Creating game with params:", {
        rule_type: ruleType,
        stake: stakeInSmallestUnit,
        matchmaking_type: matchmakingType,
      });

      socket.emit("create_game", {
        rule_type: ruleType,
        stake: stakeInSmallestUnit,
        matchmaking_type: matchmakingType,
      });

      // Timeout handler - reset state if no response in 10 seconds
      const timeoutId = setTimeout(() => {
        setIsCreating(false);
        setError("Server took too long to respond. Please try again.");
      }, 10000);

      // Clear timeout when we get a response
      socket.once("game_created", () => clearTimeout(timeoutId));
      socket.once("error", () => clearTimeout(timeoutId));
    } catch (err) {
      console.error("Error creating game", err);
      setError("Failed to create game. Please try again.");
      setIsCreating(false);
    }
  }, [socket, isConnected, stake, ruleType, matchmakingType]);

  const handleJoinWithCode = useCallback(async () => {
    if (!socket) {
      setError("Connection not initialized. Please refresh the page.");
      return;
    }

    if (!isConnected) {
      setError("Connecting to server... Please wait a moment and try again.");
      return;
    }

    if (!address) {
      setError("Please connect your wallet first.");
      return;
    }

    if (inviteCode.length !== 8) {
      setError("Invite code must be 8 characters");
      return;
    }

    try {
      setError("");
      setIsJoining(true);
      setJoinContractStep('fetching');

      console.log("🎮 Fetching game details for invite code:", inviteCode);

      // Step 1: Fetch game details from backend
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const response = await fetch(`${apiUrl}/api/games/by-invite/${inviteCode}`);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || 'Game not found');
      }

      const data = await response.json();
      const gameDetails = data.data;

      console.log("📋 Game details:", gameDetails);

      // Store game details and stake amount
      setGameToJoin(gameDetails);
      setJoinStakeAmount(gameDetails.stakeUSDC);

      // Refetch allowance for the join stake amount
      await refetchJoinAllowance();

      // Step 2: Check if USDC approval is needed
      if (needsJoinApproval) {
        setJoinContractStep('approving');
        approveJoin();
        return;
      }

      // Step 3: If already approved, join game on contract
      setJoinContractStep('joining');
      joinGameOnChain(BigInt(gameDetails.contract_game_id));

    } catch (err) {
      console.error("Error joining game", err);
      setError(err instanceof Error ? err.message : "Failed to join game. Please try again.");
      setIsJoining(false);
      setJoinContractStep('idle');
      setGameToJoin(null);
    }
  }, [socket, isConnected, address, inviteCode, needsJoinApproval, approveJoin, joinGameOnChain, refetchJoinAllowance]);

  return (
    <div className="space-y-4">
      {error && (
        <Card className="border border-[var(--error)]/60">
          <CardContent className="flex items-center gap-3 py-3 text-sm font-medium text-white">
            <span className="flex h-2 w-2 rounded-full bg-red-400 animate-pulse" />
            {error}
          </CardContent>
        </Card>
      )}

      {/* Rules Selection */}
      <Card className="glass">
        <CardHeader className="pb-2 pt-4">
          <CardTitle className="text-sm">Game Rules</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <Select value={ruleType} onValueChange={(value) => setRuleType(value as RuleType)}>
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Select rule set" />
            </SelectTrigger>
            <SelectContent>
              {RULE_OPTIONS.map((rule) => (
                <SelectItem key={rule.value} value={rule.value}>
                  <span className="mr-2">{rule.flag}</span>
                  {rule.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Stake Selection */}
      <Card className="glass">
        <CardHeader className="pb-2 pt-4">
          <CardTitle className="text-sm">Stake (USDC)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <div className="grid grid-cols-4 gap-1.5">
            {QUICK_STAKES.map((amount) => (
              <Button
                key={amount}
                variant="outline"
                size="sm"
                onClick={() => {
                  setStake(amount.toString());
                  setIsCustomStake(false);
                }}
                className={cn(
                  "font-semibold text-sm transition-all",
                  !isCustomStake && parseFloat(stake) === amount && SOLID_SELECTED_BUTTON_CLASSES
                )}
              >
                ${amount}
              </Button>
            ))}
          </div>

          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--text-muted)] text-sm">
              $
            </span>
            <Input
              type="number"
              value={isCustomStake ? stake : ""}
              onChange={(e) => {
                setStake(e.target.value);
                setIsCustomStake(true);
              }}
              placeholder="Custom"
              min="1"
              step="1"
              className="pl-6 h-9 text-sm"
            />
          </div>
        </CardContent>
      </Card>

      {/* Matchmaking Selection */}
      <Card className="glass">
        <CardHeader className="pb-2 pt-4">
          <CardTitle className="text-sm">Matchmaking</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMatchmakingType(MatchmakingType.AUTO)}
              className={cn(
                "h-auto flex-col gap-1 py-2.5 transition-all",
                matchmakingType === MatchmakingType.AUTO && SOLID_SELECTED_BUTTON_CLASSES
              )}
            >
              <Users className="h-4 w-4" />
              <span className="font-semibold text-xs">Auto</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMatchmakingType(MatchmakingType.INVITE)}
              className={cn(
                "h-auto flex-col gap-1 py-2.5 transition-all",
                matchmakingType === MatchmakingType.INVITE && SOLID_SELECTED_BUTTON_CLASSES
              )}
            >
              <UserPlus className="h-4 w-4" />
              <span className="font-semibold text-xs">Invite</span>
            </Button>
          </div>

          {matchmakingType === MatchmakingType.AUTO && (
            <Button
              onClick={handleCreateGame}
              disabled={isCreating || !isConnected}
              size="lg"
              className={cn("w-full font-bold", SOLID_SELECTED_BUTTON_CLASSES)}
            >
              {isCreating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Searching...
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
              size="lg"
              className={cn("w-full font-bold", SOLID_SELECTED_BUTTON_CLASSES)}
            >
              {isCreating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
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
        <CardHeader className="pb-2 pt-4">
          <CardTitle className="text-sm">Join by Code</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex gap-2">
            <Input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase().slice(0, 8))}
              placeholder="ABCD1234"
              maxLength={8}
              className="font-mono text-center tracking-wider uppercase h-9 text-sm"
            />
            <Button
              onClick={handleJoinWithCode}
              disabled={isJoining || inviteCode.length !== 8 || !isConnected}
              size="sm"
              className="shrink-0"
            >
              {isJoining ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                  {joinContractStep === 'fetching' && 'Loading...'}
                  {joinContractStep === 'approving' && 'Approve'}
                  {joinContractStep === 'joining' && 'Joining'}
                  {joinContractStep === 'notifying' && 'Done'}
                  {joinContractStep === 'idle' && 'Join'}
                </>
              ) : needsJoinApproval && gameToJoin ? (
                "Approve & Join"
              ) : (
                "Join"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}