"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAccount } from "wagmi";
import {
  BoardState,
  Game,
  GameMode,
  GameStatus,
  Move,
  MoveData,
  PlayerColor,
} from "@onchain-checkers/shared-types";

import { CheckersBoard } from "./CheckersBoard";
import { useExistingSocket } from "@/lib/useSocket";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { AlertCircle, Crown, Loader2, Trophy, Users2 } from "lucide-react";

interface GameRoomProps {
  gameId: string;
  onBack: () => void;
}

type GameWithPlayers = Game & {
  player1_wallet_address?: string | null;
  player2_wallet_address?: string | null;
  player1_farcaster_id?: string | null;
  player2_farcaster_id?: string | null;
};

const formatIdentifier = (value?: string | null, fallbackText = "Waiting...") => {
  if (!value || value.length < 10) {
    return fallbackText;
  }
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
};

const formatStatusLabel = (value: string) =>
  value
    .split("_")
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");

const getStatusLabel = (status: GameStatus) => {
  switch (status) {
    case GameStatus.WAITING:
      return "Waiting";
    case GameStatus.MATCHED:
      return "Matched";
    case GameStatus.PLAYING:
      return "In progress";
    case GameStatus.COMPLETED:
      return "Completed";
    case GameStatus.DISPUTED:
      return "Disputed";
    case GameStatus.CANCELLED:
      return "Cancelled";
    default:
      return formatStatusLabel(status);
  }
};

const getStatusTone = (status: GameStatus) => {
  switch (status) {
    case GameStatus.WAITING:
      return "border border-amber-400/30 bg-amber-500/20 text-amber-100";
    case GameStatus.MATCHED:
      return "border border-sky-400/30 bg-sky-500/20 text-sky-100";
    case GameStatus.PLAYING:
      return "border border-emerald-400/30 bg-emerald-500/20 text-emerald-100";
    case GameStatus.COMPLETED:
      return "border border-purple-400/40 bg-purple-500/20 text-purple-100";
    case GameStatus.DISPUTED:
      return "border border-red-400/40 bg-red-500/20 text-red-100";
    case GameStatus.CANCELLED:
      return "border border-slate-400/40 bg-slate-500/20 text-slate-100";
    default:
      return "border border-white/20 bg-white/10 text-white";
  }
};

export function GameRoom({ gameId, onBack }: GameRoomProps) {
  const { socket, isConnected } = useExistingSocket();
  const { address } = useAccount();
  const [game, setGame] = useState<GameWithPlayers | null>(null);
  const [boardState, setBoardState] = useState<BoardState | null>(null);
  const [currentTurn, setCurrentTurn] = useState<PlayerColor | null>(null);
  const [playerColor, setPlayerColor] = useState<PlayerColor | null>(null);
  const [gameStatus, setGameStatus] = useState<GameStatus>(GameStatus.WAITING);
  const [winner, setWinner] = useState<string | null>(null);
  const [error, setError] = useState<string>("");

  const gameRef = useRef<GameWithPlayers | null>(null);

  const applyGameSnapshot = useCallback((snapshot: GameWithPlayers) => {
    setGame((prev) => {
      const merged: GameWithPlayers = {
        ...(prev ?? {}),
        ...snapshot,
        player1_wallet_address:
          snapshot.player1_wallet_address ?? prev?.player1_wallet_address ?? null,
        player2_wallet_address:
          snapshot.player2_wallet_address ?? prev?.player2_wallet_address ?? null,
        player1_farcaster_id:
          snapshot.player1_farcaster_id ?? prev?.player1_farcaster_id ?? null,
        player2_farcaster_id:
          snapshot.player2_farcaster_id ?? prev?.player2_farcaster_id ?? null,
      };

      gameRef.current = merged;
      return merged;
    });

    if (snapshot.board_state) {
      setBoardState(snapshot.board_state as BoardState);
    }

    if (snapshot.current_turn) {
      setCurrentTurn(snapshot.current_turn as PlayerColor);
    }

    if (snapshot.status) {
      setGameStatus(snapshot.status as GameStatus);
    }

    setWinner(snapshot.winner_id || null);
  }, []);

  const fetchGame = useCallback(async () => {
    if (!gameId) return;

    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "";
      const response = await fetch(`${baseUrl}/api/games/${gameId}`);
      if (!response.ok) {
        throw new Error("Failed to fetch game");
      }

      const result = await response.json();
      const rawData = (result?.data ?? result) as GameWithPlayers;

      applyGameSnapshot(rawData);
      setError("");
    } catch (err) {
      console.error("Error fetching game:", err);
      setError("Failed to load game");
    }
  }, [gameId, applyGameSnapshot]);

  useEffect(() => {
    fetchGame();
  }, [fetchGame]);

  useEffect(() => {
    if (!game || !address) {
      setPlayerColor(null);
      return;
    }

    const normalizedAddress = address.toLowerCase();
    const player1Wallet = game.player1_wallet_address?.toLowerCase() ?? null;
    const player2Wallet = game.player2_wallet_address?.toLowerCase() ?? null;

    if (player1Wallet === normalizedAddress) {
      setPlayerColor(PlayerColor.RED);
    } else if (player2Wallet === normalizedAddress) {
      setPlayerColor(PlayerColor.BLACK);
    } else {
      setPlayerColor(null);
    }
  }, [address, game]);

  useEffect(() => {
    if (!socket || !isConnected) return;

    socket.emit("join_game", { game_id: gameId });

    const mergeWithSnapshot = (incoming: Game) => {
      const current = gameRef.current;
      const incomingWithExtras = incoming as GameWithPlayers;
      const snapshot: GameWithPlayers = {
        ...incomingWithExtras,
        player1_wallet_address:
          incomingWithExtras.player1_wallet_address ?? current?.player1_wallet_address ?? null,
        player2_wallet_address:
          incomingWithExtras.player2_wallet_address ?? current?.player2_wallet_address ?? null,
        player1_farcaster_id:
          incomingWithExtras.player1_farcaster_id ?? current?.player1_farcaster_id ?? null,
        player2_farcaster_id:
          incomingWithExtras.player2_farcaster_id ?? current?.player2_farcaster_id ?? null,
      };

      applyGameSnapshot(snapshot);
    };

    const handleGameJoined = (incoming: Game) => {
      mergeWithSnapshot(incoming);
    };

    const handleGameMatched = (incoming: Game) => {
      mergeWithSnapshot(incoming);
    };

    const handleGameStarted = (incoming: Game) => {
      mergeWithSnapshot(incoming);
      setGameStatus(GameStatus.PLAYING);
      setError("");
    };

    const handleMoveMade = (moveData: MoveData) => {
      if (moveData.board_state_after) {
        setBoardState(moveData.board_state_after as BoardState);
        setGame((prev) =>
          prev
            ? {
                ...prev,
                board_state: moveData.board_state_after as BoardState,
                current_turn:
                  moveData.player_color === PlayerColor.RED
                    ? PlayerColor.BLACK
                    : PlayerColor.RED,
              }
            : prev
        );
        if (gameRef.current) {
          gameRef.current = {
            ...gameRef.current,
            board_state: moveData.board_state_after as BoardState,
            current_turn:
              moveData.player_color === PlayerColor.RED
                ? PlayerColor.BLACK
                : PlayerColor.RED,
          };
        }
      }
      setCurrentTurn(
        moveData.player_color === PlayerColor.RED ? PlayerColor.BLACK : PlayerColor.RED
      );
      setError("");
    };

    const handleInvalidMove = (reason: string) => {
      console.error("Invalid move:", reason);
      setError(`Invalid move: ${reason}`);
    };

    const handleGameEnded = (incoming: Game) => {
      mergeWithSnapshot(incoming);
      setGameStatus(GameStatus.COMPLETED);
      setWinner(incoming.winner_id || null);
    };

    const handleSocketError = (err: any) => {
      console.error("Socket error:", err);
      setError(err.message || "An error occurred");
    };

    socket.on("game_joined", handleGameJoined);
    socket.on("game_matched", handleGameMatched);
    socket.on("game_started", handleGameStarted);
    socket.on("move_made", handleMoveMade);
    socket.on("invalid_move", handleInvalidMove);
    socket.on("game_ended", handleGameEnded);
    socket.on("error", handleSocketError);

    return () => {
      socket.emit("leave_game", { game_id: gameId });
      socket.off("game_joined", handleGameJoined);
      socket.off("game_matched", handleGameMatched);
      socket.off("game_started", handleGameStarted);
      socket.off("move_made", handleMoveMade);
      socket.off("invalid_move", handleInvalidMove);
      socket.off("game_ended", handleGameEnded);
      socket.off("error", handleSocketError);
    };
  }, [socket, isConnected, gameId, applyGameSnapshot]);

  const handleMove = (move: Move) => {
    if (!socket || !isConnected || !playerColor) {
      setError("Not connected to server");
      return;
    }

    setError("");

    socket.emit("make_move", {
      game_id: gameId,
      move,
    });
  };

  if (!game || !boardState || !playerColor) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-4"
        style={{ background: "var(--bg-primary)" }}
      >
        <Card className="w-full max-w-sm border border-[var(--glass-border)] text-center">
          <CardHeader className="items-center gap-2">
            <Loader2 className="h-8 w-8 animate-spin text-white" />
            <CardTitle className="text-xl text-white">Loading match</CardTitle>
            <CardDescription>Fetching the latest board state…</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const isMyTurn = currentTurn === playerColor;
  const playerUserId = playerColor === PlayerColor.RED ? game.player1_id : game.player2_id;
  const opponentUserId = playerColor === PlayerColor.RED ? game.player2_id : game.player1_id;
  const didIWin = playerUserId ? winner === playerUserId : false;

  const isRedPlayer = playerColor === PlayerColor.RED;
  const opponentColor = isRedPlayer ? PlayerColor.BLACK : PlayerColor.RED;

  const myWalletAddress = isRedPlayer ? game.player1_wallet_address : game.player2_wallet_address;
  const opponentWalletAddress = isRedPlayer ? game.player2_wallet_address : game.player1_wallet_address;

  const isFreePlay = game.game_mode === GameMode.FREE_PLAY;
  const isAIOpponent = isFreePlay && playerColor === PlayerColor.RED;

  const myIdentifier = formatIdentifier(myWalletAddress ?? playerUserId ?? undefined, "Unknown player");
  const opponentIdentifier = isAIOpponent
    ? `AI (${game.ai_difficulty || "medium"})`
    : formatIdentifier(opponentWalletAddress ?? opponentUserId ?? undefined, "Waiting…");

  const myColorLabel = isRedPlayer ? "Red" : "Black";
  const opponentColorLabel = opponentColor === PlayerColor.RED ? "Red" : "Black";

  const myAvatarGradient =
    playerColor === PlayerColor.RED
      ? "bg-gradient-to-br from-red-400 to-pink-500"
      : "bg-gradient-to-br from-slate-500 to-slate-800";
  const opponentAvatarGradient =
    opponentColor === PlayerColor.RED
      ? "bg-gradient-to-br from-red-400 to-pink-500"
      : "bg-gradient-to-br from-slate-500 to-slate-800";

  const currentTurnLabel =
    currentTurn === PlayerColor.RED ? "Red" : currentTurn === PlayerColor.BLACK ? "Black" : "—";

  const rawStake = Number(game.stake);
  const stakeAmount = Number.isFinite(rawStake) ? rawStake / 1_000_000 : 0;
  const prizeAmount = Number.isFinite(rawStake) ? (rawStake * 2 * 0.995) / 1_000_000 : 0;

  const matchSubtitle = isFreePlay
    ? isAIOpponent
      ? "Practice against our AI with no stakes."
      : "Practice with a friend without risking USDC."
    : `Stake: ${stakeAmount.toFixed(2)} USDC · Prize: ${prizeAmount.toFixed(2)} USDC`;

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-primary)" }}>
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6">
        <Card className="border border-[var(--glass-border)]">
          <CardHeader className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-3 text-white">
                {isFreePlay ? <Users2 className="h-5 w-5" /> : <Trophy className="h-5 w-5" />}
                {isFreePlay ? "Practice match" : "Ranked match"}
              </CardTitle>
              <CardDescription>{matchSubtitle}</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide",
                  getStatusTone(gameStatus)
                )}
              >
                {getStatusLabel(gameStatus)}
              </span>
              <Button
                variant="ghost"
                className="border border-white/20 text-white hover:bg-white/10"
                onClick={onBack}
              >
                Leave match
              </Button>
            </div>
          </CardHeader>
        </Card>

        {error && (
          <Card className="border border-[var(--error)]/60">
            <CardContent className="flex items-center gap-3 py-4 text-sm font-medium text-white">
              <AlertCircle className="h-4 w-4" />
              {error}
            </CardContent>
          </Card>
        )}

        {!isConnected && (
          <Card className="border border-[var(--warning)]/40">
            <CardContent className="py-4 text-sm font-medium" style={{ color: "var(--text-primary)" }}>
              Connection lost. Attempting to reconnect…
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)_minmax(0,280px)]">
          <div className="space-y-4">
            <Card className="border border-[var(--glass-border)]">
              <CardHeader>
                <CardTitle className="text-lg text-white">Opponent</CardTitle>
                <CardDescription>
                  {isAIOpponent ? "AI opponent" : opponentIdentifier === "Waiting…" ? "Waiting for player" : "Ready"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className={cn("h-12 w-12 rounded-full border border-white/20", opponentAvatarGradient)} />
                  <div className="space-y-1">
                    <div className="font-mono text-sm text-white break-all">{opponentIdentifier}</div>
                    <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                      Playing as {opponentColorLabel}
                    </div>
                  </div>
                </div>
                {isAIOpponent && (
                  <div className="rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-xs" style={{ color: "var(--text-secondary)" }}>
                    The AI plays quickly and never disconnects. Take your time and practice new strategies.
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border border-[var(--glass-border)]">
              <CardHeader>
                <CardTitle className="text-lg text-white">Match details</CardTitle>
                <CardDescription>Live status of this match.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                  <span style={{ color: "var(--text-secondary)" }}>Rule set</span>
                  <span className="font-semibold capitalize text-white">{String(game.rule_type).toLowerCase()}</span>
                </div>
                {!isFreePlay && (
                  <>
                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                      <span style={{ color: "var(--text-secondary)" }}>Stake</span>
                      <span className="font-semibold text-white">{stakeAmount.toFixed(2)} USDC</span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                      <span style={{ color: "var(--text-secondary)" }}>Prize</span>
                      <span className="font-semibold text-white">{prizeAmount.toFixed(2)} USDC</span>
                    </div>
                  </>
                )}
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                  <span style={{ color: "var(--text-secondary)" }}>Current turn</span>
                  <span className="font-semibold text-white">{currentTurnLabel}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            <Card className="border border-[var(--glass-border)]">
              <CardHeader className="space-y-2 text-center">
                <CardTitle className="flex items-center justify-center gap-2 text-xl text-white">
                  {isMyTurn ? <Crown className="h-5 w-5 text-amber-200" /> : <Users2 className="h-5 w-5" />}
                  {isMyTurn ? "Your move" : isAIOpponent ? "AI thinking" : "Opponent's move"}
                </CardTitle>
                <CardDescription>
                  {gameStatus === GameStatus.COMPLETED
                    ? "The match has finished."
                    : isMyTurn
                    ? "Select a piece and plan your next move."
                    : "Waiting for the opponent to move."}
                </CardDescription>
              </CardHeader>
              <CardContent className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <CheckersBoard
                  boardState={boardState}
                  currentTurn={currentTurn}
                  playerColor={playerColor}
                  onMove={handleMove}
                  disabled={!isMyTurn || gameStatus !== GameStatus.PLAYING}
                />
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            <Card className="border border-[var(--glass-border)]">
              <CardHeader>
                <CardTitle className="text-lg text-white">You</CardTitle>
                <CardDescription>Your wallet and color for this match.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className={cn("h-12 w-12 rounded-full border border-white/20", myAvatarGradient)} />
                  <div className="space-y-1">
                    <div className="font-mono text-sm text-white break-all">{myIdentifier}</div>
                    <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                      Playing as {myColorLabel}
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-xs" style={{ color: "var(--text-secondary)" }}>
                  Moves are validated on-chain rules. Complete captures when available and watch for double jumps!
                </div>
              </CardContent>
            </Card>

            <Card className="border border-[var(--glass-border)]">
              <CardHeader>
                <CardTitle className="text-lg text-white">Match summary</CardTitle>
                <CardDescription>Key facts at a glance.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                  <span style={{ color: "var(--text-secondary)" }}>Mode</span>
                  <span className="font-semibold text-white">{String(game.game_mode).toLowerCase()}</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                  <span style={{ color: "var(--text-secondary)" }}>Players</span>
                  <span className="font-semibold text-white">
                    {myColorLabel} vs {opponentColorLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                  <span style={{ color: "var(--text-secondary)" }}>Status</span>
                  <span className="font-semibold text-white">{getStatusLabel(gameStatus)}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {gameStatus === GameStatus.COMPLETED && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <Card className="w-full max-w-md border border-[var(--glass-border)] text-center">
            <CardHeader className="space-y-2">
              <CardTitle className="flex items-center justify-center gap-2 text-2xl text-white">
                {didIWin ? <Trophy className="h-6 w-6" /> : <Users2 className="h-6 w-6" />}
                {didIWin ? "Victory" : "Good game"}
              </CardTitle>
              <CardDescription>
                {didIWin
                  ? isFreePlay
                    ? "You outplayed your opponent."
                    : `You won ${prizeAmount.toFixed(2)} USDC!`
                  : isFreePlay
                  ? "Practice makes perfect—try another match."
                  : "Your opponent takes the prize this time."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                {didIWin
                  ? "Great job! Return to the lobby to queue for your next challenge."
                  : "Review the replay in your mind, adjust your tactics, and jump back in."}
              </p>
            </CardContent>
            <CardFooter>
              <Button className="w-full" onClick={onBack}>
                Return to lobby
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}
    </div>
  );
}
