"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MatchmakingType, RuleType, Game } from "@playmate/shared-types";
import { useCreateCompetitiveGame } from "@/lib/useCreateCompetitiveGame";
import { useJoinCompetitiveGame } from "@/lib/useJoinCompetitiveGame";
import { useExistingSocket } from "@/lib/useSocket";
import { InviteCodeDisplay } from "@/components/InviteCodeDisplay";
import { LoadingWave } from "@/components/LoadingWave";
import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { BrutalistInput } from "@/components/ui/neo/BrutalistInput";
import { MacWindow } from "@/components/ui/neo/MacWindow";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Users, UserPlus, Loader2, DollarSign, AlertCircle, X, Gamepad2, Zap } from "lucide-react";
import { useAccount } from "wagmi";
import { usePrivyAuth } from "@/lib/usePrivyAuth";
import { useSocketStore } from "@/stores/socketStore";
import { useZone } from "@/hooks/useZone";

interface LobbyZoneProps {
  gameType?: "checkers" | "chess";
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

interface MatchNodeProps {
  id: string;
  stake: number;
  ruleType: string;
  players: number;
  onJoin: (id: string) => void;
}

function MatchNode({ id, stake, ruleType, players, onJoin }: MatchNodeProps) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      whileHover={{ scale: 1.02, boxShadow: "0 0 20px rgba(139, 69, 19, 0.3)" }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      className="relative p-4 border-2 border-neo-black bg-neo-white shadow-[4px_4px_0px_0px_var(--neo-black)] cursor-pointer"
      onClick={() => onJoin(id)}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black/60">
          {ruleType}
        </span>
        <span className="flex items-center gap-1 font-mono text-sm font-bold text-[var(--brown-primary)]">
          <DollarSign className="w-4 h-4" />
          {stake}
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-xs text-neo-black/50">{players}/2 players</span>
        <motion.div
          className="w-2 h-2 rounded-full bg-[var(--success)]"
          animate={{ scale: [1, 1.2, 1], opacity: [0.8, 1, 0.8] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      </div>
    </motion.div>
  );
}

export function LobbyZone({ gameType = "checkers" }: LobbyZoneProps) {
  const { goToGame } = useZone();
  const { socket, isConnected } = useExistingSocket();
  const { isVerified, requestSignature } = useSocketStore();
  const socketRef = useRef(socket);
  const { address } = useAccount();
  const { ensureWalletConnected } = usePrivyAuth();

  const [gameTab, setGameTab] = useState<"checkers" | "chess">(gameType);
  const [ruleType, setRuleType] = useState<RuleType>(
    gameType === "chess" ? RuleType.CHESS_STANDARD : RuleType.INTERNATIONAL
  );
  const [stake, setStake] = useState("10");
  const [isCustomStake, setIsCustomStake] = useState(false);
  const [matchmakingType, setMatchmakingType] = useState<MatchmakingType>(MatchmakingType.AUTO);
  const [inviteCode, setInviteCode] = useState("");
  const [error, setError] = useState<string>("");
  const [createdGame, setCreatedGame] = useState<{ id: string; invite_code?: string; contract_game_id?: string } | null>(null);
  const [isWaitingForJoinBackend, setIsWaitingForJoinBackend] = useState(false);
  const [activeMatches, setActiveMatches] = useState<any[]>([]);

  const {
    createCompetitiveGame,
    step: createStep,
    isCreatingOnChain,
    isApproving: isApprovingCreate,
    error: createError,
  } = useCreateCompetitiveGame();

  const {
    joinCompetitiveGame,
    step: joinStep,
    isProcessing: isJoiningOnChain,
    error: joinError,
  } = useJoinCompetitiveGame();

  const [gameToJoin, setGameToJoin] = useState<any | null>(null);

  useEffect(() => {
    socketRef.current = socket;
  }, [socket]);

  useEffect(() => {
    const currentSocket = socketRef.current;
    if (!currentSocket || !isConnected) return;

    const handleActiveGamesSnapshot = (payload: { games: Game[] }) => {
      setActiveMatches(payload.games.filter(g => g.status === "waiting"));
    };

    const handleGameMatched = (game: Game) => {
      goToGame(game.id);
    };

    const handleGameUpdated = (game: any) => {
      if (game.matchmaking_type === "invite" && game.invite_code && game.contract_game_id) {
        setCreatedGame({
          id: game.id,
          invite_code: game.invite_code,
          contract_game_id: game.contract_game_id,
        });
      }
      if (game.status === "matched") {
        goToGame(game.id);
      }
    };

    currentSocket.on("active_games_snapshot", handleActiveGamesSnapshot);
    currentSocket.on("game_matched", handleGameMatched);
    currentSocket.on("game_updated", handleGameUpdated);

    return () => {
      currentSocket.off("active_games_snapshot", handleActiveGamesSnapshot);
      currentSocket.off("game_matched", handleGameMatched);
      currentSocket.off("game_updated", handleGameUpdated);
    };
  }, [isConnected, goToGame]);

  useEffect(() => {
    if (joinStep === 'complete' && socket && gameToJoin && !isWaitingForJoinBackend) {
      setIsWaitingForJoinBackend(true);
      const timeoutId = setTimeout(() => {
        setIsWaitingForJoinBackend(false);
        setError("Server took too long to respond. Please refresh.");
      }, 10000);

      const handleGameMatched = () => {
        clearTimeout(timeoutId);
        goToGame(gameToJoin.id);
      };

      socket.once("game_matched", handleGameMatched);

      return () => {
        clearTimeout(timeoutId);
        socket.off("game_matched", handleGameMatched);
      };
    }
  }, [joinStep, socket, gameToJoin, isWaitingForJoinBackend, goToGame]);

  useEffect(() => {
    if (createError) setError(createError);
  }, [createError]);

  useEffect(() => {
    if (joinError) setError(joinError);
  }, [joinError]);

  const handleCreateGame = useCallback(async () => {
    if (!address) {
      ensureWalletConnected();
      return;
    }
    if (!socket || !isConnected) {
      setError("Connecting to server...");
      return;
    }

    try {
      setError("");

      if (!isVerified && requestSignature) {
        try {
          await requestSignature();
        } catch (err) {
          setError("Wallet verification required for competitive games.");
          return;
        }
      }

      const normalizedStake = Math.max(parseFloat(stake) || 0, 1);
      await createCompetitiveGame({
        stakeUSDC: normalizedStake,
        isPrivate: false,
        ruleType,
        matchmakingType,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create game.");
    }
  }, [address, socket, isConnected, isVerified, requestSignature, stake, ruleType, matchmakingType, createCompetitiveGame, ensureWalletConnected]);

  const handleJoinMatch = useCallback(async (gameId: string) => {
    if (!address) {
      ensureWalletConnected();
      return;
    }
    const match = activeMatches.find(m => m.id === gameId);
    if (!match) return;

    try {
      setError("");
      if (!isVerified && requestSignature) {
        await requestSignature();
      }

      const stakeUSDC = typeof match.stakeUSDC === "number"
        ? match.stakeUSDC
        : Number(match.stakeUSDC ?? Number(match.stake) / 1_000_000);

      setGameToJoin(match);
      await joinCompetitiveGame({
        backendGameId: match.id,
        contractGameId: match.contract_game_id,
        stakeUSDC,
        inviteCode: "",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to join game.");
    }
  }, [address, ensureWalletConnected, isVerified, requestSignature, activeMatches, joinCompetitiveGame]);

  const handleJoinWithCode = useCallback(async () => {
    if (!address) {
      ensureWalletConnected();
      return;
    }
    if (!socket || !isConnected) {
      setError("Connecting to server...");
      return;
    }
    if (inviteCode.length !== 8) {
      setError("Invite code must be 8 characters");
      return;
    }

    try {
      setError("");

      if (!isVerified && requestSignature) {
        await requestSignature();
      }

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const response = await fetch(`${apiUrl}/api/games/by-invite/${inviteCode}`);

      if (!response.ok) throw new Error('Game not found');
      const data = await response.json();
      const gameDetails = data.data;

      if (!gameDetails.contract_game_id) throw new Error("Game not on-chain.");

      setGameToJoin(gameDetails);
      const stakeUSDC = typeof gameDetails.stakeUSDC === "number"
        ? gameDetails.stakeUSDC
        : Number(gameDetails.stakeUSDC ?? Number(gameDetails.stake) / 1_000_000);

      await joinCompetitiveGame({
        backendGameId: gameDetails.id,
        contractGameId: gameDetails.contract_game_id,
        stakeUSDC,
        inviteCode,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to join game.");
      setGameToJoin(null);
    }
  }, [address, socket, isConnected, isVerified, requestSignature, inviteCode, joinCompetitiveGame, ensureWalletConnected]);

  const isCreating = isCreatingOnChain || isApprovingCreate;
  const isJoining = isJoiningOnChain || isWaitingForJoinBackend;
  const showLoadingWave = matchmakingType === MatchmakingType.AUTO && createStep === 'complete';

  const createStepLabel = (() => {
    switch (createStep) {
      case 'approving': return 'Approving USDC...';
      case 'creating': return 'Waiting for signature...';
      case 'extracting_id': return 'Confirming transaction...';
      case 'notifying': return 'Generating invite code...';
      default: return 'Processing...';
    }
  })();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="w-full h-full overflow-auto"
    >
      <div className="min-h-full p-4 md:p-6 space-y-6">
        <div className="flex gap-2 md:gap-4">
          <BrutalistButton
            active={gameTab === "checkers"}
            onClick={() => setGameTab("checkers")}
            className={cn(
              "flex-1 h-12 md:h-14 text-sm md:text-base font-bold border-2",
              gameTab === "checkers" && "bg-[var(--brown-primary)] text-white border-neo-black"
            )}
          >
            ⚫ CHECKERS
          </BrutalistButton>
          <BrutalistButton
            active={gameTab === "chess"}
            onClick={() => setGameTab("chess")}
            className={cn(
              "flex-1 h-12 md:h-14 text-sm md:text-base font-bold border-2",
              gameTab === "chess" && "bg-[var(--success)] text-white border-[#15803d]"
            )}
          >
            ♟️ CHESS
          </BrutalistButton>
        </div>

        <MacWindow title={`Match Config: ${gameTab.toUpperCase()}`}>
          <div className="space-y-6 p-2">
            {showLoadingWave && <LoadingWave />}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="border-2 border-neo-black bg-[var(--error)] p-4 shadow-neo-sm font-mono"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-white flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-white uppercase tracking-wider">Setup Failed</p>
                    <p className="font-sans text-xs text-white/80 mt-0.5">{error} — Your funds have not been moved.</p>
                  </div>
                  <button onClick={() => setError("")} className="text-white/70 hover:text-white transition-colors flex-shrink-0">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            )}

            <div className="space-y-2">
              <label className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black">
                Game Rules
              </label>
              <Select value={ruleType} onValueChange={(value) => setRuleType(value as RuleType)}>
                <SelectTrigger className="h-12 w-full border-2 border-neo-black bg-neo-white font-mono rounded-none focus:ring-0">
                  <SelectValue placeholder="Select rule set" />
                </SelectTrigger>
                <SelectContent className="border-2 border-neo-black bg-neo-white rounded-none">
                  {RULE_OPTIONS.map((rule) => (
                    <SelectItem key={rule.value} value={rule.value} className="font-mono focus:bg-neo-black focus:text-neo-white rounded-none cursor-pointer">
                      <span className="mr-2">{rule.flag}</span>
                      {rule.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <label className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black">
                Stake (USDC)
              </label>
              <div className="flex flex-wrap gap-2">
                {QUICK_STAKES.map((amount) => {
                  const isSelected = !isCustomStake && parseFloat(stake) === amount;
                  return (
                    <motion.div
                      key={amount}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      <BrutalistButton
                        active={isSelected}
                        onClick={() => { setStake(amount.toString()); setIsCustomStake(false); }}
                        className="h-10 px-4 min-w-[60px]"
                      >
                        ${amount}
                      </BrutalistButton>
                    </motion.div>
                  );
                })}
              </div>
              <div className="relative">
                <BrutalistInput
                  type="number"
                  value={isCustomStake ? stake : ""}
                  onChange={(e) => { setStake(e.target.value); setIsCustomStake(true); }}
                  placeholder="CUSTOM AMOUNT"
                  className="pl-10"
                />
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white" />
              </div>
            </div>

            <div className="space-y-3">
              <label className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black">
                Matchmaking
              </label>
              <div className="flex gap-2">
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="flex-1">
                  <BrutalistButton
                    active={matchmakingType === MatchmakingType.AUTO}
                    onClick={() => setMatchmakingType(MatchmakingType.AUTO)}
                    className="w-full gap-2"
                  >
                    <Users className="h-4 w-4" />
                    <span>Auto</span>
                  </BrutalistButton>
                </motion.div>
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="flex-1">
                  <BrutalistButton
                    active={matchmakingType === MatchmakingType.INVITE}
                    onClick={() => setMatchmakingType(MatchmakingType.INVITE)}
                    className="w-full gap-2"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Invite</span>
                  </BrutalistButton>
                </motion.div>
              </div>
            </div>

            {matchmakingType === MatchmakingType.INVITE && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-3 pt-4 border-t-2 border-neo-black border-dashed"
              >
                <label className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black">
                  Invite Code
                </label>
                {createdGame ? (
                  <InviteCodeDisplay inviteCode={createdGame.invite_code!} />
                ) : isCreating ? (
                  <div className="border-2 border-neo-black bg-neo-white p-4 shadow-neo-sm space-y-3 font-mono">
                    <div className="flex items-center gap-3">
                      <Loader2 className="h-5 w-5 animate-spin flex-shrink-0 text-neo-black" />
                      <span className="text-xs font-bold uppercase tracking-wider text-neo-black">
                        {createStepLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {(['approving', 'creating', 'extracting_id', 'notifying'] as const).map((s, i) => {
                        const steps = ['approving', 'creating', 'extracting_id', 'notifying'] as const;
                        const currentIdx = steps.indexOf(createStep as typeof steps[number]);
                        const isDone = currentIdx > i;
                        const isActive = currentIdx === i;
                        return (
                          <div key={s} className={`h-2 flex-1 border border-neo-black ${isDone ? 'bg-neo-black' : isActive ? 'bg-[var(--warning)]' : 'bg-neo-platinum'}`} />
                        );
                      })}
                    </div>
                    <p className="font-sans text-xs text-neo-black/60">
                      Please keep this page open.
                    </p>
                  </div>
                ) : (
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleCreateGame}
                    disabled={!isConnected}
                    className="w-full h-14 text-lg bg-neo-black text-neo-white hover:bg-neo-black/80 font-bold border-2 border-neo-black"
                  >
                    GENERATE INVITE
                  </motion.button>
                )}
              </motion.div>
            )}

            {matchmakingType === MatchmakingType.AUTO && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleCreateGame}
                disabled={isCreating || !isConnected}
                className="w-full h-14 mt-4 text-lg bg-[var(--brown-primary)] text-white border-2 border-neo-black hover:bg-[var(--brown-hover)] font-bold flex items-center justify-center gap-2"
              >
                {isCreating ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    {createStep === 'approving' ? 'APPROVING...' : createStep === 'creating' ? 'SIGNING...' : 'SEARCHING...'}
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5" />
                    FIND OPPONENT
                  </>
                )}
              </motion.button>
            )}

            <div className="mt-8 pt-6 border-t-4 border-double border-neo-black">
              <label className="font-mono text-xs font-bold uppercase tracking-wider text-neo-black mb-2 block">
                Join with Code
              </label>
              <div className="flex gap-2">
                <BrutalistInput
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase().slice(0, 8))}
                  placeholder="ENTER CODE"
                  maxLength={8}
                  className="text-center tracking-widest uppercase flex-1"
                />
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <BrutalistButton
                    onClick={handleJoinWithCode}
                    disabled={isJoining || inviteCode.length !== 8 || !isConnected}
                    className="w-24 bg-neo-white"
                  >
                    {isJoining ? <Loader2 className="h-5 w-5 animate-spin" /> : "JOIN"}
                  </BrutalistButton>
                </motion.div>
              </div>
            </div>
          </div>
        </MacWindow>

        {activeMatches.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="flex items-center gap-2 mb-4">
              <Gamepad2 className="w-5 h-5 text-[var(--brown-primary)]" />
              <h3 className="font-mono text-sm font-bold uppercase tracking-wider">Active Matches</h3>
              <motion.span
                className="px-2 py-0.5 text-xs font-bold bg-[var(--brown-primary)] text-white rounded-full"
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                {activeMatches.length}
              </motion.span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              <AnimatePresence mode="popLayout">
                {activeMatches.slice(0, 8).map((match) => (
                  <MatchNode
                    key={match.id}
                    id={match.id}
                    stake={Number(match.stake) / 1_000_000}
                    ruleType={match.rule_type}
                    players={match.player2_id ? 2 : 1}
                    onJoin={handleJoinMatch}
                  />
                ))}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
