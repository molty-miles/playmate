"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "wagmi";
import {
  BoardState,
  Game,
  GameMode,
  GameStatus,
  Move,
  MoveData,
  PlayerColor,
  Position,
} from "@onchain-checkers/shared-types";

import { CheckersBoard } from "./CheckersBoard";
import { useExistingSocket } from "@/lib/useSocket";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AlertCircle, Crown, Loader2, Timer, Trophy, WifiOff } from "lucide-react";

interface GameRoomProps {
  gameId: string;
  onBack: () => void;
}

type GameWithPlayers = Game & {
  player1_wallet_address?: string | null;
  player2_wallet_address?: string | null;
  player1_farcaster_id?: string | null;
  player2_farcaster_id?: string | null;
  turn_time_limit_seconds?: number | null;
  turn_time_remaining_seconds?: number | null;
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
      return "In Progress";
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

const matchStatusTone: Record<GameStatus, string> = {
  [GameStatus.WAITING]: "bg-amber-500/20 text-amber-200",
  [GameStatus.MATCHED]: "bg-sky-500/20 text-sky-100",
  [GameStatus.PLAYING]: "bg-emerald-500/25 text-emerald-100",
  [GameStatus.COMPLETED]: "bg-indigo-500/25 text-indigo-100",
  [GameStatus.DISPUTED]: "bg-red-500/25 text-red-100",
  [GameStatus.CANCELLED]: "bg-slate-500/25 text-slate-100",
};

const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const formatPosition = (position: Position, boardSize: number) => {
  const column = letters[position.col] ?? `C${position.col}`;
  const row = boardSize - position.row;
  return `${column}${row}`;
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
  const [pendingMove, setPendingMove] = useState<Move | null>(null);
  const [turnTimer, setTurnTimer] = useState<number | null>(null);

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
        turn_time_limit_seconds:
          snapshot.turn_time_limit_seconds ?? prev?.turn_time_limit_seconds ?? null,
        turn_time_remaining_seconds:
          snapshot.turn_time_remaining_seconds ?? prev?.turn_time_remaining_seconds ?? null,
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

    if (typeof snapshot.turn_time_remaining_seconds === "number") {
      setTurnTimer(snapshot.turn_time_remaining_seconds);
    } else if (typeof snapshot.turn_time_limit_seconds === "number") {
      setTurnTimer(snapshot.turn_time_limit_seconds);
    } else {
      setTurnTimer(null);
    }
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
        turn_time_limit_seconds:
          incomingWithExtras.turn_time_limit_seconds ?? current?.turn_time_limit_seconds ?? null,
        turn_time_remaining_seconds:
          incomingWithExtras.turn_time_remaining_seconds ?? current?.turn_time_remaining_seconds ?? null,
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
                  moveData.player_color === PlayerColor.RED ? PlayerColor.BLACK : PlayerColor.RED,
              }
            : prev
        );
        if (gameRef.current) {
          gameRef.current = {
            ...gameRef.current,
            board_state: moveData.board_state_after as BoardState,
            current_turn:
              moveData.player_color === PlayerColor.RED ? PlayerColor.BLACK : PlayerColor.RED,
          };
        }
      }
      setCurrentTurn(
        moveData.player_color === PlayerColor.RED ? PlayerColor.BLACK : PlayerColor.RED
      );

      const remaining = gameRef.current?.turn_time_remaining_seconds;
      const limit = gameRef.current?.turn_time_limit_seconds;
      if (typeof remaining === "number") {
        setTurnTimer(remaining);
      } else if (typeof limit === "number") {
        setTurnTimer(limit);
      } else {
        setTurnTimer(null);
      }

      setPendingMove(null);
      setError("");
    };

    const handleInvalidMove = (reason: string) => {
      console.error("Invalid move:", reason);
      setError(`Invalid move: ${reason}`);
      setPendingMove(null);
    };

    const handleGameEnded = (incoming: Game) => {
      mergeWithSnapshot(incoming);
      setGameStatus(GameStatus.COMPLETED);
      setWinner(incoming.winner_id || null);
      setTurnTimer(null);
      setPendingMove(null);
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

  useEffect(() => {
    if (currentTurn !== playerColor) {
      setPendingMove(null);
    }
  }, [currentTurn, playerColor]);

  useEffect(() => {
    if (turnTimer === null) return;

    const interval = window.setInterval(() => {
      setTurnTimer((prev) => {
        if (prev === null) return null;
        return prev > 0 ? prev - 1 : 0;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [turnTimer]);

  const commitMove = (move: Move) => {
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

  const handleExitMatch = () => {
    if (socket) {
      socket.emit("leave_game", { game_id: gameId });
    }
    onBack();
  };

  const countdownLabel = useMemo(() => {
    if (turnTimer === null) {
      return "—:—";
    }
    const minutes = Math.floor(turnTimer / 60)
      .toString()
      .padStart(2, "0");
    const seconds = (turnTimer % 60).toString().padStart(2, "0");
    return `${minutes}:${seconds}`;
  }, [turnTimer]);

  if (!game || !boardState || !playerColor) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#12091A] px-4">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#24133A] px-6 py-8 text-center shadow-[0_25px_60px_rgba(7,3,18,0.55)]">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-10 w-10 animate-spin text-purple-200" />
            <div className="space-y-1">
              <p className="text-xl font-semibold text-white">Loading match</p>
              <p className="text-sm text-white/60">Fetching the latest board state…</p>
            </div>
          </div>
        </div>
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

  const myColorLabel = isRedPlayer ? "Red" : "Blue";
  const opponentColorLabel = opponentColor === PlayerColor.RED ? "Red" : "Blue";

  const currentTurnLabel =
    currentTurn === PlayerColor.RED ? "Red" : currentTurn === PlayerColor.BLACK ? "Blue" : "—";

  const rawStake = Number(game.stake);
  const stakeAmount = Number.isFinite(rawStake) ? rawStake / 1_000_000 : 0;
  const prizeAmount = Number.isFinite(rawStake) ? (rawStake * 2 * 0.995) / 1_000_000 : 0;

  const matchSubtitle = isFreePlay
    ? isAIOpponent
      ? "Practice against our AI with no stakes."
      : "Practice with a friend without risking USDC."
    : `Stake: ${stakeAmount.toFixed(2)} USDC · Prize: ${prizeAmount.toFixed(2)} USDC`;

  const turnIndicatorText = gameStatus === GameStatus.COMPLETED
    ? didIWin
      ? "Match complete — You won!"
      : "Match complete — Opponent takes it"
    : isMyTurn
    ? `Your move (${myColorLabel})`
    : isAIOpponent && gameStatus === GameStatus.PLAYING
    ? "AI is planning its move"
    : `Opponent's move (${opponentColorLabel})`;

  const canSubmitMove =
    Boolean(pendingMove) &&
    isMyTurn &&
    gameStatus === GameStatus.PLAYING;

  const pendingMoveLabel = pendingMove
    ? `${formatPosition(pendingMove.from, boardState.boardSize)} → ${formatPosition(
        pendingMove.to,
        boardState.boardSize
      )}`
    : null;

  const infoTiles = [
    {
      label: "Rule set",
      value: formatStatusLabel(String(game.rule_type)),
    },
    {
      label: "Mode",
      value: isFreePlay ? "Practice" : "Ranked",
    },
    {
      label: "Current turn",
      value: currentTurnLabel,
    },
  ];

  if (!isFreePlay) {
    infoTiles.splice(1, 0, {
      label: "Stake",
      value: `${stakeAmount.toFixed(2)} USDC`,
    });
    infoTiles.splice(2, 0, {
      label: "Prize",
      value: `${prizeAmount.toFixed(2)} USDC`,
    });
  }

  return (
    <div className="min-h-screen bg-[#12091A] pb-24 text-white md:pb-20">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-12 pt-6 md:gap-8 md:pb-16 md:pt-10">
        <div className="rounded-[32px] border border-white/5 bg-[#24133A] p-6 shadow-[0_35px_80px_rgba(7,3,18,0.55)]">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.4em] text-white/50">
                <span>{isFreePlay ? "Practice Match" : "Ranked Match"}</span>
                <span
                  className={cn(
                    "rounded-full px-3 py-1 text-[0.65rem] font-semibold tracking-[0.25em]",
                    matchStatusTone[gameStatus]
                  )}
                >
                  {getStatusLabel(gameStatus)}
                </span>
              </div>
              <div className="space-y-2">
                <h1 className="text-3xl font-semibold leading-tight md:text-4xl">Checkers Match</h1>
                <p className="text-sm text-white/60 md:text-base">{matchSubtitle}</p>
              </div>
            </div>
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2 rounded-2xl border border-purple-500/40 bg-[#321C4F] px-4 py-2 text-sm font-semibold text-purple-100 shadow-[0_0_40px_rgba(168,85,247,0.32)]">
                <Timer className="h-4 w-4 text-purple-200" />
                <span>{countdownLabel}</span>
              </div>
              <Button
                variant="ghost"
                className="rounded-2xl border border-white/10 bg-white/5 px-6 py-3 text-sm font-semibold text-white shadow-[0_20px_30px_rgba(8,4,16,0.4)] transition hover:bg-white/10"
                onClick={handleExitMatch}
              >
                Exit Match
              </Button>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-3xl border border-red-500/40 bg-[#24133A] px-5 py-4 text-sm font-medium text-red-200 shadow-[0_25px_50px_rgba(139,20,74,0.35)]">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 text-red-300" />
              <span>{error}</span>
            </div>
          </div>
        )}

        {!isConnected && (
          <div className="rounded-3xl border border-amber-500/30 bg-[#24133A] px-5 py-4 text-sm font-medium text-amber-200">
            <div className="flex items-center gap-3">
              <WifiOff className="h-5 w-5 text-amber-300" />
              <span>Connection lost. Attempting to reconnect…</span>
            </div>
          </div>
        )}

        <div className="rounded-3xl border border-white/5 bg-[#24133A] px-5 py-4">
          <div className="grid gap-4 text-sm text-white/70 sm:grid-cols-2 lg:grid-cols-3">
            {infoTiles.map((item) => (
              <div key={item.label} className="flex flex-col gap-1">
                <span className="text-[0.7rem] uppercase tracking-[0.3em] text-white/40">
                  {item.label}
                </span>
                <span className="text-sm font-semibold text-white">{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-purple-500/50 bg-[#2D1B45] px-4 py-3 text-center text-sm font-semibold uppercase tracking-[0.2em] text-purple-100 shadow-[0_0_35px_rgba(168,85,247,0.35)]">
          <span className={cn(gameStatus === GameStatus.PLAYING && "animate-pulse")}>{turnIndicatorText}</span>
        </div>

        <div className="rounded-[36px] border border-white/5 bg-[#24133A] p-3 shadow-[0_45px_90px_rgba(0,0,0,0.6)] md:p-6">
          <CheckersBoard
            boardState={boardState}
            currentTurn={currentTurn}
            playerColor={playerColor}
            disabled={!isMyTurn || gameStatus !== GameStatus.PLAYING}
            pendingMove={pendingMove}
            onMoveSelected={(move) => {
              setError("");
              setPendingMove(move);
            }}
          />
        </div>

        <div className="rounded-3xl border border-white/5 bg-[#24133A] px-5 py-4 text-sm text-white/70">
          {pendingMoveLabel ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Crown className="h-4 w-4 text-purple-200" />
                <span>Move ready</span>
              </div>
              <span className="rounded-full bg-[#321C4F] px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] text-purple-100">
                {pendingMoveLabel}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm">
              <Crown className="h-4 w-4 text-white/40" />
              <span>Select a piece and a destination square to queue your move.</span>
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Button
            className="w-full rounded-3xl bg-purple-600 py-5 text-base font-semibold text-white shadow-[0_30px_50px_rgba(168,85,247,0.35)] transition hover:bg-purple-500 disabled:cursor-not-allowed disabled:bg-purple-900/40 disabled:text-white/50"
            onClick={() => {
              if (!pendingMove) return;
              commitMove(pendingMove);
              setPendingMove(null);
            }}
            disabled={!canSubmitMove}
          >
            Make Move
          </Button>
          <Button
            variant="ghost"
            className="w-full rounded-3xl border border-white/10 bg-gray-700 py-5 text-base font-semibold text-white shadow-[0_25px_45px_rgba(0,0,0,0.45)] transition hover:bg-gray-600"
            onClick={handleExitMatch}
          >
            Resign
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-3xl border border-white/5 bg-[#24133A] px-5 py-4">
            <p className="text-[0.7rem] uppercase tracking-[0.3em] text-white/40">You</p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="font-mono text-sm text-white">{myIdentifier}</span>
              <span className="rounded-full bg-[#321C4F] px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] text-purple-100">
                {myColorLabel}
              </span>
            </div>
          </div>
          <div className="rounded-3xl border border-white/5 bg-[#24133A] px-5 py-4">
            <p className="text-[0.7rem] uppercase tracking-[0.3em] text-white/40">Opponent</p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="font-mono text-sm text-white">{opponentIdentifier}</span>
              <span className="rounded-full bg-[#321C4F] px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] text-purple-100">
                {opponentColorLabel}
              </span>
            </div>
          </div>
        </div>
      </div>

      {gameStatus === GameStatus.COMPLETED && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-[32px] border border-white/5 bg-[#24133A] px-6 py-8 text-center shadow-[0_35px_80px_rgba(0,0,0,0.65)]">
            <div className="space-y-4">
              <div className="flex items-center justify-center gap-3 text-2xl font-semibold">
                {didIWin ? (
                  <Trophy className="h-7 w-7 text-amber-200" />
                ) : (
                  <Crown className="h-7 w-7 text-purple-200" />
                )}
                <span>{didIWin ? "Victory" : "Good Game"}</span>
              </div>
              <p className="text-sm text-white/70">
                {didIWin
                  ? isFreePlay
                    ? "You outplayed your opponent."
                    : `You won ${prizeAmount.toFixed(2)} USDC!`
                  : isFreePlay
                  ? "Practice makes perfect—try another match."
                  : "Your opponent takes the prize this time."}
              </p>
              <Button
                className="w-full rounded-3xl bg-purple-600 py-4 text-base font-semibold text-white hover:bg-purple-500"
                onClick={handleExitMatch}
              >
                Return to Lobby
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
