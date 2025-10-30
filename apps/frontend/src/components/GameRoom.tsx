"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAccount } from "wagmi";
import { CheckersBoard } from "./CheckersBoard";
import { BoardState, Move, MoveData, PlayerColor, GameStatus, Game, GameMode } from "@onchain-checkers/shared-types";
import { useExistingSocket } from "../lib/useSocket";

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
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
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

  const applyGameSnapshot = useCallback(
    (snapshot: GameWithPlayers) => {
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
    },
    []
  );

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
          incomingWithExtras.player1_wallet_address ??
          current?.player1_wallet_address ??
          null,
        player2_wallet_address:
          incomingWithExtras.player2_wallet_address ??
          current?.player2_wallet_address ??
          null,
        player1_farcaster_id:
          incomingWithExtras.player1_farcaster_id ??
          current?.player1_farcaster_id ??
          null,
        player2_farcaster_id:
          incomingWithExtras.player2_farcaster_id ??
          current?.player2_farcaster_id ??
          null,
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

  // Loading state
  if (!game || !boardState || !playerColor) {
    return (
      <div className="min-h-screen bg-animated-gradient flex items-center justify-center p-4">
        <div className="glass-card rounded-3xl p-12 text-center max-w-md">
          <div className="text-6xl mb-4 animate-bounce-slow">🎮</div>
          <div className="space-y-3">
            <div className="h-6 bg-white bg-opacity-20 rounded-full w-2/3 mx-auto animate-pulse"></div>
            <div className="h-4 bg-white bg-opacity-20 rounded-full w-1/2 mx-auto animate-pulse"></div>
          </div>
          <p className="mt-6 text-white font-heading text-lg">Loading game...</p>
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
    : formatIdentifier(opponentWalletAddress ?? opponentUserId ?? undefined, "Waiting...");

  const myColorLabel = isRedPlayer ? "Red" : "Black";
  const opponentColorLabel = opponentColor === PlayerColor.RED ? "Red" : "Black";

  const myAvatarGradient =
    playerColor === PlayerColor.RED
      ? "bg-gradient-to-br from-red-400 to-pink-500"
      : "bg-gradient-to-br from-gray-600 to-black";
  const opponentAvatarGradient =
    opponentColor === PlayerColor.RED
      ? "bg-gradient-to-br from-red-400 to-pink-500"
      : "bg-gradient-to-br from-gray-600 to-black";

  const myBadgeGradient =
    playerColor === PlayerColor.RED
      ? "bg-gradient-to-br from-red-400 to-pink-500"
      : "bg-gradient-to-br from-gray-600 to-black";
  const opponentBadgeGradient =
    opponentColor === PlayerColor.RED
      ? "bg-gradient-to-br from-red-400 to-pink-500"
      : "bg-gradient-to-br from-gray-600 to-black";

  const rawStake = Number(game.stake);
  const stakeAmount = Number.isFinite(rawStake) ? rawStake / 1_000_000 : 0;
  const prizeAmount = Number.isFinite(rawStake)
    ? (rawStake * 2 * 0.995) / 1_000_000
    : 0;

  return (
    <div className="min-h-screen bg-animated-gradient px-2 sm:px-4 md:px-6 lg:px-8 py-3 sm:py-4 md:py-6 lg:py-8">
      <div className="max-w-7xl mx-auto">
        {/* Error Display */}
        {error && (
          <div className="mb-3 sm:mb-4 glass-card border-2 border-red-300 rounded-xl sm:rounded-2xl p-3 sm:p-4 animate-pulse">
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="text-2xl sm:text-3xl flex-shrink-0">❌</span>
              <span className="font-heading font-semibold text-red-800 text-sm sm:text-base">{error}</span>
            </div>
          </div>
        )}

        {/* Connection Status */}
        {!isConnected && (
          <div className="mb-3 sm:mb-4 glass-card border-2 border-yellow-300 rounded-xl sm:rounded-2xl p-3 sm:p-4 animate-pulse">
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="text-2xl sm:text-3xl animate-spin-slow flex-shrink-0">⚠️</span>
              <span className="font-heading font-semibold text-yellow-800 text-sm sm:text-base">Connection lost. Reconnecting...</span>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-5 md:p-6 mb-4 sm:mb-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-0">
            <div className="flex-1">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-display text-white mb-1 flex items-center gap-2 sm:gap-3">
                <span className="text-2xl sm:text-3xl md:text-4xl animate-bounce-slow">
                  {isFreePlay ? '📚' : '⚔️'}
                </span>
                <span>{isFreePlay ? 'Practice Mode' : 'Battle in Progress'}</span>
              </h1>
              <p className="text-purple-200 font-heading text-sm sm:text-base">
                {isFreePlay ? (
                  'Free Play - No Stakes 🎮'
                ) : (
                  `Prize Pool: ${prizeAmount.toFixed(2)} USDC 💰`
                )}
              </p>
            </div>
            <button
              onClick={onBack}
              className="w-full sm:w-auto px-4 sm:px-6 py-2 sm:py-3 rounded-xl bg-white bg-opacity-20 hover:bg-opacity-30 text-white font-heading font-semibold text-sm sm:text-base transition-all transform hover:scale-105 backdrop-blur-sm"
            >
              Leave Game
            </button>
          </div>
        </div>

        {/* 3-Panel Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 md:gap-6">
          {/* Left Panel - Opponent (3 cols) - Hidden on mobile, visible on lg */}
          <div className="hidden lg:block lg:col-span-3 space-y-3 md:space-y-4">
            {/* Opponent Card */}
            <div className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-5 md:p-6 border-2 border-white border-opacity-20">
              <div className="text-center">
                {isAIOpponent ? (
                  <div className="w-16 sm:w-20 md:w-24 h-16 sm:h-20 md:h-24 mx-auto mb-3 sm:mb-4 flex items-center justify-center text-4xl sm:text-5xl md:text-6xl animate-float">
                    🤖
                  </div>
                ) : (
                  <div className={`w-16 sm:w-20 md:w-24 h-16 sm:h-20 md:h-24 mx-auto mb-3 sm:mb-4 rounded-full ${opponentAvatarGradient} shadow-2xl border-2 sm:border-4 border-white animate-float`}></div>
                )}
                <h3 className="font-heading text-base sm:text-lg font-bold text-white mb-1">
                  {isAIOpponent ? 'AI Opponent' : 'Opponent'}
                </h3>
                <p className="text-xs sm:text-sm text-purple-200 font-mono mb-3 sm:mb-4 break-all px-2">
                  {opponentIdentifier}
                </p>
                <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-black bg-opacity-30 border border-white border-opacity-20">
                  <div className={`w-3 h-3 sm:w-4 sm:h-4 rounded-full shadow-lg ${opponentBadgeGradient}`}></div>
                  <span className="text-white font-heading text-xs sm:text-sm font-semibold">{opponentColorLabel}</span>
                </div>
              </div>
            </div>

            {/* Game Stats */}
            <div className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-5 md:p-6">
              <h4 className="font-heading font-bold text-white mb-3 sm:mb-4 flex items-center gap-2">
                <span className="text-lg sm:text-xl">📊</span>
                <span className="text-sm sm:text-base">Game Info</span>
              </h4>
              <div className="space-y-2 sm:space-y-3 text-xs sm:text-sm">
                {!isFreePlay && (
                  <>
                    <div className="flex justify-between items-center p-3 rounded-xl bg-white bg-opacity-10">
                      <span className="text-purple-200 font-heading">💰 Stake</span>
                      <span className="font-heading font-bold text-white">
                        {stakeAmount.toFixed(2)} USDC
                      </span>
                    </div>
                    <div className="flex justify-between items-center p-3 rounded-xl bg-gradient-to-r from-green-400 to-emerald-500 bg-opacity-20">
                      <span className="text-green-200 font-heading">🏆 Prize</span>
                      <span className="font-heading font-bold text-green-300">
                        {prizeAmount.toFixed(2)} USDC
                      </span>
                    </div>
                  </>
                )}
                {isFreePlay && (
                  <div className="flex justify-between items-center p-3 rounded-xl bg-gradient-to-r from-blue-400 to-cyan-500 bg-opacity-20">
                    <span className="text-blue-200 font-heading">🎮 Mode</span>
                    <span className="font-heading font-bold text-blue-300">
                      Practice
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center p-3 rounded-xl bg-white bg-opacity-10">
                  <span className="text-purple-200 font-heading">🎯 Rules</span>
                  <span className="font-heading font-semibold text-white capitalize">
                    {game.rule_type}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Center Panel - Game Board (6 cols) */}
          <div className="lg:col-span-6 space-y-3 sm:space-y-4">
            {/* Turn Indicator */}
            <div className="glass-card rounded-2xl sm:rounded-3xl p-3 sm:p-4 md:p-5 text-center">
              <div className={`inline-flex items-center gap-2 sm:gap-3 md:gap-4 px-4 sm:px-6 md:px-8 py-2 sm:py-3 md:py-4 rounded-xl sm:rounded-2xl transition-all duration-500 transform ${
                isMyTurn
                  ? 'bg-gradient-to-r from-green-400 to-emerald-500 scale-105 shadow-2xl'
                  : 'bg-white bg-opacity-20'
              }`}>
                <div className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full ${
                  currentTurn === PlayerColor.RED
                    ? 'bg-gradient-to-br from-red-400 to-pink-500'
                    : 'bg-gradient-to-br from-gray-600 to-black'
                } animate-pulse shadow-lg flex-shrink-0`}></div>
                <span className="font-heading font-bold text-white text-sm sm:text-base md:text-xl">
                  {isMyTurn ? '✨ Your Turn!' : isAIOpponent ? '🤖 AI Thinking...' : '⏳ Opponent Thinking...'}
                </span>
              </div>
            </div>

            {/* Board with enhanced visual */}
            <div className="glass-card rounded-2xl sm:rounded-3xl p-3 sm:p-4 md:p-6 shadow-2xl">
              <div className="relative">
                {/* Board background glow */}
                <div className="absolute inset-0 bg-gradient-to-br from-game-purple-500 to-game-pink-500 rounded-xl sm:rounded-2xl blur-xl sm:blur-2xl opacity-20 animate-pulse"></div>

                {/* Actual board */}
                <div className="relative">
                  <CheckersBoard
                    boardState={boardState}
                    currentTurn={currentTurn}
                    playerColor={playerColor}
                    onMove={handleMove}
                    disabled={!isMyTurn || gameStatus !== GameStatus.PLAYING}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Panel - Player Info (3 cols) - Hidden on mobile, visible on lg */}
          <div className="hidden lg:block lg:col-span-3 space-y-3 md:space-y-4">
            {/* Your Card - Highlighted */}
            <div className="relative overflow-hidden glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-5 md:p-6 border-2 border-game-purple-400">
              {/* Spotlight effect */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 sm:w-40 h-32 sm:h-40 bg-game-purple-400 rounded-full blur-2xl sm:blur-3xl opacity-30 animate-pulse"></div>

              <div className="relative text-center">
                <div className={`w-16 sm:w-20 md:w-24 h-16 sm:h-20 md:h-24 mx-auto mb-3 sm:mb-4 rounded-full ${myAvatarGradient} shadow-2xl border-2 sm:border-4 border-white animate-float`} style={{ animationDelay: '0.5s' }}></div>
                <h3 className="font-heading text-base sm:text-lg font-bold text-white mb-1">
                  You
                </h3>
                <p className="text-xs sm:text-sm text-purple-200 font-mono mb-3 sm:mb-4 break-all px-2">
                  {myIdentifier}
                </p>
                <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white bg-opacity-20 border border-white border-opacity-30">
                  <div className={`w-3 h-3 sm:w-4 sm:h-4 rounded-full shadow-lg animate-pulse ${myBadgeGradient}`}></div>
                  <span className="text-white font-heading text-xs sm:text-sm font-semibold">{myColorLabel}</span>
                </div>
              </div>
            </div>

            {/* Move History */}
            <div className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-5 md:p-6 max-h-64 sm:max-h-80 md:max-h-96 flex flex-col">
              <h4 className="font-heading font-bold text-white mb-3 sm:mb-4 flex items-center gap-2">
                <span className="text-lg sm:text-xl">📜</span>
                <span className="text-sm sm:text-base">Move History</span>
              </h4>
              <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar">
                <div className="text-center py-6 sm:py-8">
                  <span className="text-3xl sm:text-4xl mb-2 block opacity-50">⚡</span>
                  <p className="text-xs sm:text-sm text-purple-200 font-heading">No moves yet</p>
                  <p className="text-xs text-purple-300 mt-1">Make your first move!</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Game Over Modal */}
        {gameStatus === GameStatus.COMPLETED && (
          <div className="fixed inset-0 bg-black bg-opacity-70 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4">
            <div className={`relative bg-gradient-to-br ${
              didIWin
                ? 'from-green-400 to-emerald-500'
                : 'from-gray-400 to-gray-600'
            } rounded-2xl sm:rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl transform transition-all`}>
              {/* Decorative elements */}
              {didIWin && (
                <>
                  <div className="absolute top-3 sm:top-4 left-3 sm:left-4 text-2xl sm:text-3xl md:text-4xl animate-bounce-slow">🎉</div>
                  <div className="absolute top-3 sm:top-4 right-3 sm:right-4 text-2xl sm:text-3xl md:text-4xl animate-bounce-slow" style={{ animationDelay: '0.2s' }}>🎊</div>
                  <div className="absolute bottom-3 sm:bottom-4 left-6 sm:left-8 text-xl sm:text-2xl md:text-3xl animate-float">✨</div>
                  <div className="absolute bottom-3 sm:bottom-4 right-6 sm:right-8 text-xl sm:text-2xl md:text-3xl animate-float" style={{ animationDelay: '0.3s' }}>💫</div>
                </>
              )}

              <div className="relative z-10 text-center">
                <div className="text-5xl sm:text-6xl md:text-8xl mb-3 sm:mb-4 animate-bounce-slow">
                  {didIWin ? '🏆' : '😢'}
                </div>
                <h2 className="text-2xl sm:text-3xl md:text-4xl font-display text-white mb-3 sm:mb-4">
                  {didIWin ? "Victory!" : "Defeat"}
                </h2>
                <p className="text-white text-sm sm:text-base md:text-lg font-heading mb-4 sm:mb-6 bg-black bg-opacity-20 rounded-xl sm:rounded-2xl p-3 sm:p-4">
                  {didIWin
                    ? `Congratulations! You won ${prizeAmount.toFixed(2)} USDC! 💰`
                    : "Better luck next time, champion!"}
                </p>
                <button
                  onClick={onBack}
                  className="btn-playful w-full py-3 sm:py-4 rounded-xl sm:rounded-2xl bg-white text-gray-800 font-heading text-base sm:text-lg md:text-xl font-bold shadow-xl hover:shadow-2xl transition-all"
                >
                  Back to Lobby
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
