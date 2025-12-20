import { Server, Socket } from "socket.io";
import { GameService } from "../services/GameService";
import { MatchmakingService } from "../services/MatchmakingService";
import { AIService, ChessAIService } from "../services/AIService";
import { autoSettlementService } from "../services/AutoSettlementService";
import { logger } from "../utils/logger";
import { AuthenticatedSocket } from "../middleware/socketAuth";
import { setupTournamentSocketHandlers } from "./tournamentHandlers";
import { GameEngine } from "@onchain-checkers/game-engine";
import { ChessEngine } from "@onchain-checkers/chess-engine";
import { aiMoveQueue } from "../utils/AIMoveQueue";
import { memoryMonitor } from "../utils/memoryMonitor";
import type {
  CreateGameRequest,
  JoinGameRequest,
  Move,
  ChessMove,
  ServerToClientEvents,
  ClientToServerEvents,
  Game,
  PlayerColor,
  AIDifficulty,
  BoardState,
  ChessBoardState,
  RuleType,
  GameMode,
} from "@onchain-checkers/shared-types";
import { getGameTypeFromRule, GameType, MatchmakingType } from "@onchain-checkers/shared-types";

const gameService = new GameService();
const aiService = new AIService();
const chessAIService = new ChessAIService();

type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

// Store active AI move promises to prevent duplicate moves
const activeAIMoves = new Map<string, Promise<void>>();

/**
 * Helper function to calculate piece count for complexity factor
 */
function countPieces(game: any): number {
  if (!game.board_state || !game.board_state.pieces) {
    return 0;
  }
  return game.board_state.pieces.length;
}

/**
 * Helper function to make AI move after a delay
 * Dynamic delay based on difficulty and board complexity
 * 
 * STABILITY IMPROVEMENTS:
 * - Full try-catch wrapper to prevent unhandled exceptions
 * - Timeout protection to prevent infinite hangs
 * - Defensive null checks on game state
 * - Detailed error context for debugging
 */
async function makeAIMove(io: Server, gameId: string) {
  // Validate input early
  if (!gameId || typeof gameId !== 'string') {
    logger.error('❌ Invalid gameId provided to makeAIMove:', { gameId });
    return;
  }

  // Prevent duplicate AI moves for same game
  if (activeAIMoves.has(gameId)) {
    logger.warn(`⚠️ DUPLICATE AI MOVE ATTEMPT BLOCKED for game ${gameId} - already in progress`);
    return activeAIMoves.get(gameId);
  }

  logger.info(`🤖 Queueing AI move for game ${gameId}`);

  // Create timeout wrapper to prevent infinite hangs
  const AI_MOVE_TIMEOUT_MS = 30000; // 30 second timeout for entire operation

  const movePromise = (async () => {
    const startTime = Date.now();

    try {
      // MEMORY OPTIMIZATION: Check memory pressure before accepting AI work
      if (memoryMonitor.isMemoryPressureHigh()) {
        const stats = memoryMonitor.getMemoryStats();
        logger.warn(`⚠️ High memory pressure (${stats.heapPercentage}%) - delaying AI move for game ${gameId}`);
        // Wait 2 seconds and check again
        await new Promise(resolve => setTimeout(resolve, 2000));

        // If still under pressure, reject the move gracefully
        if (memoryMonitor.isMemoryPressureHigh()) {
          logger.error(`🚨 Memory pressure still high - rejecting AI move for game ${gameId}`);
          activeAIMoves.delete(gameId);
          // Emit error to client so game can recover
          io.to(`game:${gameId}`).emit("error", {
            code: "AI_BUSY",
            message: "Server is busy, please retry in a moment"
          });
          return;
        }
      }

      // PRODUCTION OPTIMIZATION: Queue AI moves to prevent server overload
      // Wait for queue slot before computing AI move
      await aiMoveQueue.enqueue(gameId, 0);
      logger.info(`🎯 AI move dequeued for game ${gameId} - starting computation`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown queue error';
      logger.error(`AI move queue error for game ${gameId}:`, { error: errorMessage });
      activeAIMoves.delete(gameId);
      // Emit error to client
      io.to(`game:${gameId}`).emit("error", {
        code: "AI_QUEUE_ERROR",
        message: "Failed to queue AI move, please retry"
      });
      return;
    }

    try {
      // Fetch game with defensive checks
      const game = await gameService.getGame(gameId);

      // Defensive null checks
      if (!game) {
        logger.error(`Game ${gameId} not found for AI move`);
        return;
      }

      // Validate game has required properties
      if (!game.board_state || !game.rule_type) {
        logger.error(`Game ${gameId} has invalid state for AI move`, {
          hasBoardState: !!game.board_state,
          hasRuleType: !!game.rule_type
        });
        return;
      }

      // Check if game is still in playing state
      if (game.status !== "playing") {
        logger.debug(`Game ${gameId} no longer in playing state (${game.status}) - skipping AI move`);
        return;
      }

      // Check if it's the AI's turn (black player)
      if (game.current_turn !== "black") {
        logger.debug(`Not AI's turn in game ${gameId} (current: ${game.current_turn}) - skipping`);
        return;
      }

      // Get AI difficulty with fallback
      const aiDifficulty = (game.ai_difficulty || "medium") as AIDifficulty;

      // Dynamic delay calculation based on difficulty
      const delays: Record<string, number> = {
        'easy': 300,
        'medium': 600,
        'hard': 900
      };
      const baseDelay = delays[aiDifficulty as string] || 600;

      // Add random variation (±20%) for more natural feel
      const variation = baseDelay * 0.2;
      const randomDelay = baseDelay + (Math.random() * variation * 2 - variation);

      // Add complexity factor (more pieces = longer thinking)
      const pieceCount = countPieces(game);
      const complexityMultiplier = pieceCount > 20 ? 1.2 : 1.0;

      const finalDelay = Math.floor(randomDelay * complexityMultiplier);

      // Wait before making the AI move
      await new Promise((resolve) => setTimeout(resolve, finalDelay));

      // Check for timeout
      if (Date.now() - startTime > AI_MOVE_TIMEOUT_MS) {
        logger.warn(`⏱️ AI move timeout for game ${gameId} - operation took too long`);
        return;
      }

      // Re-fetch game to ensure it's still in valid state after delay
      const currentGame = await gameService.getGame(gameId);
      if (!currentGame || currentGame.status !== "playing" || currentGame.current_turn !== "black") {
        logger.debug(`Game ${gameId} state changed during AI think time - skipping move`);
        return;
      }

      // Get engine with try-catch
      let engine;
      try {
        engine = gameService.getGameEngine(gameId, game.rule_type as RuleType, game.game_mode as GameMode);
      } catch (engineError) {
        logger.error(`Failed to get engine for game ${gameId}:`, engineError);
        return;
      }

      const isChess = getGameTypeFromRule(game.rule_type as RuleType) === GameType.CHESS;

      // Get AI move based on game type with try-catch for AI computation
      let aiMove: Move | ChessMove | null = null;

      try {
        if (isChess) {
          aiMove = chessAIService.getAIMove(
            engine as ChessEngine,
            game.board_state as ChessBoardState,
            "black" as PlayerColor,
            aiDifficulty as AIDifficulty
          );
        } else {
          aiMove = aiService.getAIMove(
            engine as GameEngine,
            game.board_state as BoardState,
            "black" as PlayerColor,
            aiDifficulty as AIDifficulty
          );
        }
      } catch (aiError) {
        logger.error(`AI computation error for game ${gameId}:`, {
          error: aiError instanceof Error ? aiError.message : 'Unknown AI error',
          difficulty: aiDifficulty,
          isChess,
          pieceCount
        });
        return;
      }

      if (!aiMove) {
        logger.warn(`AI has no legal moves in game ${gameId}`);
        // End game - player wins
        try {
          const endedGame = await gameService.endGame(gameId, game.player1_id);
          io.to(`game:${gameId}`).emit("game_ended", endedGame);
        } catch (endError) {
          logger.error(`Failed to end game ${gameId} after no AI moves:`, endError);
        }
        return;
      }

      // Make the AI move using the special AI move method
      const result = await gameService.makeAIMove(
        gameId,
        aiMove,
        "black" as PlayerColor
      );

      if (!result.isValid) {
        logger.error(`AI move was invalid in game ${gameId}: ${result.reason}`);
        return;
      }

      // Emit the move
      io.to(`game:${gameId}`).emit("move_made", result.moveData!);

      const duration = Date.now() - startTime;
      logger.info(`✅ AI move completed for game ${gameId} in ${duration}ms`);

      // Check if game ended
      if (result.gameEnded) {
        try {
          const endedGame = await gameService.endGame(gameId, result.winner!);
          io.to(`game:${gameId}`).emit("game_ended", endedGame);
          logger.info(`🏁 Free play game ${gameId} ended. Winner: ${result.winner}`);
        } catch (endError) {
          logger.error(`Failed to emit game_ended for ${gameId}:`, endError);
        }
      }
    } catch (error) {
      // Catch-all for any unhandled errors in AI move processing
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error(`❌ Error making AI move for game ${gameId}:`, {
        error: errorMessage,
        stack: errorStack,
        duration: Date.now() - startTime
      });
    } finally {
      // Always clean up active move tracking and queue
      try {
        aiMoveQueue.complete(gameId);
        activeAIMoves.delete(gameId);
        logger.debug(`🧹 Cleaned up AI move tracking for game ${gameId}`);
      } catch (cleanupError) {
        logger.error(`Cleanup error for game ${gameId}:`, cleanupError);
      }
    }
  })();

  activeAIMoves.set(gameId, movePromise);
  return movePromise;
}


/**
 * Helper function to attempt automatic settlement after game ends
 * Only triggers for competitive games with contract_game_id
 */
async function attemptAutoSettlement(game: Game, io: Server) {
  // Only settle competitive games (not free play)
  if (game.game_mode !== 'competitive') {
    logger.debug('Skipping auto settlement for non-competitive game', { gameId: game.id });
    return;
  }

  // Must have contract_game_id to settle on-chain
  if (!game.contract_game_id) {
    logger.warn('Cannot auto settle: game missing contract_game_id', { gameId: game.id });
    io.to(`game:${game.id}`).emit('game_settled_automatically', {
      success: false,
      error: 'Game not registered on blockchain',
    });
    return;
  }

  // Check if auto settlement is enabled
  if (!autoSettlementService.isEnabled()) {
    logger.debug('Auto settlement disabled, skipping', { gameId: game.id });
    // Don't emit error - just let frontend show manual settlement button
    return;
  }

  try {
    // Determine outcome based on winner
    let outcome: 'host' | 'opponent' | 'draw';

    if (game.winner_id === null) {
      outcome = 'draw';
    } else if (game.winner_id === game.player1_id) {
      outcome = 'host';
    } else if (game.winner_id === game.player2_id) {
      outcome = 'opponent';
    } else {
      logger.error('Invalid winner_id in game', {
        gameId: game.id,
        winnerId: game.winner_id,
        player1: game.player1_id,
        player2: game.player2_id,
      });
      io.to(`game:${game.id}`).emit('game_settled_automatically', {
        success: false,
        error: 'Invalid game state',
      });
      return;
    }

    logger.info('🎯 Triggering automatic settlement', {
      gameId: game.id,
      contractGameId: game.contract_game_id,
      outcome,
      winnerId: game.winner_id,
    });

    // Attempt automatic settlement
    const result = await autoSettlementService.settleGameAutomatically(
      game.contract_game_id,
      outcome
    );

    if (result.success) {
      // Notify frontend that settlement succeeded
      io.to(`game:${game.id}`).emit('game_settled_automatically', {
        success: true,
        txHash: result.txHash,
      });

      logger.info('✅ Automatic settlement completed successfully', {
        gameId: game.id,
        contractGameId: game.contract_game_id,
        txHash: result.txHash,
      });
    } else {
      // Notify frontend that auto settlement failed (user needs to settle manually)
      io.to(`game:${game.id}`).emit('game_settled_automatically', {
        success: false,
        error: result.error || 'Automatic settlement failed',
      });

      logger.warn('⚠️ Automatic settlement failed, user must settle manually', {
        gameId: game.id,
        contractGameId: game.contract_game_id,
        error: result.error,
      });
    }
  } catch (error) {
    logger.error('❌ Error in automatic settlement', {
      gameId: game.id,
      contractGameId: game.contract_game_id,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });

    // Notify frontend of failure
    io.to(`game:${game.id}`).emit('game_settled_automatically', {
      success: false,
      error: 'Automatic settlement failed',
    });
  }
}

export function setupSocketHandlers(io: Server) {
  let activeGamesBroadcastTimeout: NodeJS.Timeout | null = null;

  // Setup tournament socket handlers
  const tournamentEmitters = setupTournamentSocketHandlers(io);
  logger.info("Tournament socket handlers initialized");

  // Note: Socket.IO has built-in ping/pong heartbeat mechanism configured in index.ts
  // No need for custom heartbeat - Socket.IO will handle connection health automatically

  const emitActiveGamesSnapshot = async (target?: AuthenticatedSocket) => {
    try {
      const activeGames = await gameService.getActiveCompetitiveGames();
      if (target) {
        target.emit("active_games_snapshot", { games: activeGames });
      } else {
        io.emit("active_games_snapshot", { games: activeGames });
      }
    } catch (error: any) {
      // Non-fatal error - active games broadcast is not critical for gameplay
      // During reconnection storms or database issues, this may fail but shouldn't crash the server
      logger.warn("Failed to emit active games snapshot (non-fatal)", {
        error: error?.message,
        target: target ? "single client" : "all clients",
      });
      // Don't rethrow - let the server continue operating
    }
  };

  const scheduleActiveGamesBroadcast = () => {
    if (activeGamesBroadcastTimeout) {
      return;
    }

    activeGamesBroadcastTimeout = setTimeout(async () => {
      activeGamesBroadcastTimeout = null;
      await emitActiveGamesSnapshot();
    }, 50); // Reduced from 200ms to 50ms for better responsiveness
  };

  const matchmakingService = new MatchmakingService(
    gameService,
    io,
    scheduleActiveGamesBroadcast
  );

  io.on("connection", (socketConnection: TypedSocket) => {
    // Cast to AuthenticatedSocket after socketAuth middleware has attached user data
    const socket = socketConnection as AuthenticatedSocket;

    // Type-safe access to authenticated user data
    const userId = socket.userId;
    const walletAddress = socket.walletAddress;
    const farcasterId = socket.farcasterID;

    // Reduced logging: Removed per-connection log to reduce log volume
    socket.emit("session", {
      userId,
      walletAddress,
      farcasterId,
    });

    // Connection error handler
    socket.on("error", (error: Error) => {
      logger.error(`Socket error for user ${userId}:`, {
        message: error.message,
        code: (error as any).code,
        stack: error.stack,
      });
    });

    emitActiveGamesSnapshot(socket);

    // Create game
    socket.on("create_game", async (data: CreateGameRequest, callback?: (response: any) => void) => {
      try {
        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          logger.warn("Create game attempt without authentication");
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        logger.info(`Creating game for user ${sessionUserId}:`, {
          rule_type: data.rule_type,
          game_mode: data.game_mode,
          matchmaking_type: data.matchmaking_type,
          ai_difficulty: data.ai_difficulty,
        });

        const game = await gameService.createGame(sessionUserId, data);

        await socket.join(`game:${game.id}`);
        socket.emit("game_created", game);

        // Call the callback with success response (for frontend hook)
        if (callback && typeof callback === 'function') {
          callback({ success: true, data: game });
        }

        if (game.game_mode !== "free_play") {
          scheduleActiveGamesBroadcast();
        }

        // For free play games, immediately start the game
        if (game.game_mode === "free_play") {
          socket.emit("game_started", game);
          logger.info(`Free play game created and started: ${game.id}`);
        }
        // For competitive games, DO NOT add to matchmaking queue yet
        // Wait for frontend to complete on-chain creation first
        // Frontend will notify via game_created_on_chain event

        logger.info(`Game created: ${game.id} by user ${sessionUserId}`);
      } catch (error: any) {
        logger.error("Error creating game:", {
          error: error.message,
          stack: error.stack,
          userId: socket.userId,
          data,
        });
        socket.emit("error", {
          code: "CREATE_GAME_ERROR",
          message: error.message || "Failed to create game",
        });

        // Call the callback with error response (for frontend hook)
        if (callback && typeof callback === 'function') {
          callback({ success: false, error: error.message || "Failed to create game" });
        }
      }
    });

    // Game created on-chain notification
    socket.on("game_created_on_chain", async (data: { game_id: string; tx_hash: string; contract_game_id: string }) => {
      try {
        logger.info(`📥 Received game_created_on_chain event:`, {
          game_id: data.game_id,
          tx_hash: data.tx_hash,
          contract_game_id: data.contract_game_id,
          socket_id: socket.id,
        });

        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          logger.warn("game_created_on_chain attempt without authentication");
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        logger.info(`🔗 Game ${data.game_id} created on-chain by user ${sessionUserId}`, {
          tx_hash: data.tx_hash,
        });

        // Get the game to check if it exists and belongs to the user
        const game = await gameService.getGame(data.game_id);
        if (!game) {
          logger.error(`Game ${data.game_id} not found for on-chain notification`);
          socket.emit("error", {
            code: "GAME_NOT_FOUND",
            message: "Game not found",
          });
          return;
        }

        // Verify the user is the creator (player1)
        if (game.player1_id !== sessionUserId) {
          logger.error(`User ${sessionUserId} attempted to notify on-chain creation for game ${data.game_id} they don't own`);
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "You are not the creator of this game",
          });
          return;
        }

        // Update game with contract_game_id
        const updatedGame = await gameService.updateContractGameId(data.game_id, data.contract_game_id);

        // Emit game_updated event to notify the creator that the game is ready
        socket.emit("game_updated", updatedGame);
        logger.info(`✅ Emitted game_updated event for game ${data.game_id}`, { contract_game_id: data.contract_game_id });

        // For auto-match games, add to matchmaking queue
        if (game.matchmaking_type === MatchmakingType.AUTO) {
          logger.info(`➕ Adding game ${data.game_id} to matchmaking queue after on-chain creation`);
          await matchmakingService.addToQueue(
            game.id,
            game.rule_type as RuleType,
            game.stake,
            socket.id,
            sessionUserId
          );
          scheduleActiveGamesBroadcast();
        } else {
          // For invite games, the game is now ready for opponents to join
          logger.info(`✅ Invite game ${data.game_id} is ready for opponents (invite code: ${game.invite_code})`);
          scheduleActiveGamesBroadcast();
        }

      } catch (error: any) {
        logger.error("Error handling game_created_on_chain:", {
          error: error.message,
          stack: error.stack,
          userId: socket.userId,
          data,
        });
        socket.emit("error", {
          code: "ON_CHAIN_NOTIFICATION_ERROR",
          message: error.message || "Failed to process on-chain creation notification",
        });
      }
    });

    // Game joined on-chain notification
    socket.on("game_joined_on_chain", async (data: { game_id: string; tx_hash: string }) => {
      try {
        logger.info(`📥 Received game_joined_on_chain event:`, {
          game_id: data.game_id,
          tx_hash: data.tx_hash,
          socket_id: socket.id,
        });

        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          logger.warn("game_joined_on_chain attempt without authentication");
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        logger.info(`🔗 Game ${data.game_id} joined on-chain by user ${sessionUserId}`, {
          tx_hash: data.tx_hash,
        });

        // Get the game to verify it exists
        const game = await gameService.getGame(data.game_id);
        if (!game) {
          logger.error(`Game ${data.game_id} not found for on-chain join notification`);
          socket.emit("error", {
            code: "GAME_NOT_FOUND",
            message: "Game not found",
          });
          return;
        }

        // TODO: Optionally update game with transaction hash for audit purposes
        // await gameService.updateGameJoinTransactionHash(data.game_id, data.tx_hash);

        logger.info(`✅ Player ${sessionUserId} successfully joined game ${data.game_id} on-chain`);

        // The join_game event handler will handle starting the game
        // This is just an audit notification that on-chain join succeeded

      } catch (error: any) {
        logger.error("Error handling game_joined_on_chain:", {
          error: error.message,
          stack: error.stack,
          userId: socket.userId,
          data,
        });
        socket.emit("error", {
          code: "ON_CHAIN_NOTIFICATION_ERROR",
          message: error.message || "Failed to process on-chain join notification",
        });
      }
    });

    // Join game
    socket.on("join_game", async (data: JoinGameRequest) => {
      try {
        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        if (data.invite_code) {
          const normalizedInvite = data.invite_code.trim().toUpperCase();
          const game = await gameService.joinGame(sessionUserId, {
            invite_code: normalizedInvite,
          });

          await socket.join(`game:${game.id}`);
          matchmakingService.removeFromQueue(game.id);

          io.to(`game:${game.id}`).emit("game_matched", game);

          const startedGame = await gameService.startGame(game.id);
          io.to(`game:${game.id}`).emit("game_started", startedGame);

          // Immediately emit active games snapshot for instant UI update
          await emitActiveGamesSnapshot();

          logger.info(`Game ${game.id} started via invite code`);

          // Trigger AI move if it's AI's turn in free play mode
          if (startedGame.game_mode === "free_play" &&
            startedGame.current_turn === "black") {
            logger.info(`Triggering initial AI move for free play game ${startedGame.id}`);
            makeAIMove(io, startedGame.id);
          }

          return;
        }

        if (!data.game_id) {
          socket.emit("error", {
            code: "JOIN_GAME_ERROR",
            message: "Game ID or invite code required",
          });
          return;
        }

        const existingGame = await gameService.getGame(data.game_id);

        if (!existingGame) {
          socket.emit("error", {
            code: "JOIN_GAME_ERROR",
            message: "Game not found",
          });
          return;
        }

        const isPlayer =
          existingGame.player1_id === sessionUserId ||
          existingGame.player2_id === sessionUserId;

        if (!isPlayer && existingGame.status !== "waiting") {
          socket.emit("error", {
            code: "JOIN_GAME_ERROR",
            message: "Game already in progress",
          });
          return;
        }

        if (!isPlayer) {
          const game = await gameService.joinGame(sessionUserId, {
            game_id: existingGame.id,
          });

          await socket.join(`game:${game.id}`);
          matchmakingService.removeFromQueue(game.id);

          io.to(`game:${game.id}`).emit("game_matched", game);

          const startedGame = await gameService.startGame(game.id);
          io.to(`game:${game.id}`).emit("game_started", startedGame);

          // Immediately emit active games snapshot for instant UI update
          await emitActiveGamesSnapshot();

          logger.info(`Game ${game.id} started with players`);
          return;
        }

        await socket.join(`game:${existingGame.id}`);
        socket.emit("game_joined", existingGame);

        // Reduced logging: Only log rejoins for competitive games to reduce log volume
        if (existingGame.game_mode === "competitive") {
          logger.info(`Player ${sessionUserId} rejoined competitive game ${existingGame.id}`);
        }

        // Notify other players in competitive mode that opponent reconnected
        if (existingGame.game_mode === "competitive") {
          // Broadcast to all OTHER players in the room (not the reconnecting player)
          socket.to(`game:${existingGame.id}`).emit("player_reconnected", sessionUserId);
          // Reduced logging: Removed reconnection notification log to reduce log volume
        }

        if (existingGame.status === "playing") {
          socket.emit("game_started", existingGame as Game);

          // Trigger AI move if it's AI's turn and game is free play
          // This handles reconnection cases where AI was mid-turn
          if (existingGame.game_mode === "free_play" &&
            existingGame.current_turn === "black") {
            logger.info(`🎯 Reconnection: Triggering AI move for game ${existingGame.id} (AI's turn)`);
            makeAIMove(io, existingGame.id);
          }
        }
      } catch (error: any) {
        logger.error("Error joining game:", error);
        socket.emit("error", {
          code: "JOIN_GAME_ERROR",
          message: error.message,
        });
      }
    });

    // Make move
    socket.on("make_move", async (data: { game_id: string; move: Move }) => {
      try {
        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        const game = await gameService.getGame(data.game_id);
        if (!game) {
          socket.emit("error", {
            code: "MOVE_ERROR",
            message: "Game not found",
          });
          return;
        }

        const result = await gameService.makeMove(
          data.game_id,
          sessionUserId,
          data.move
        );

        if (!result.isValid) {
          socket.emit("invalid_move", result.reason || "Invalid move");
          return;
        }

        io.to(`game:${data.game_id}`).emit("move_made", result.moveData!);

        if (result.gameEnded) {
          const endedGame = await gameService.endGame(
            data.game_id,
            result.winner!
          );
          io.to(`game:${data.game_id}`).emit("game_ended", endedGame);
          scheduleActiveGamesBroadcast();

          logger.info(`Game ${data.game_id} ended. Winner: ${result.winner}`);

          // Attempt automatic settlement for competitive games
          attemptAutoSettlement(endedGame, io);
        } else if (game.game_mode === "free_play") {
          // Trigger AI move for free play games
          makeAIMove(io, data.game_id);
        }
      } catch (error: any) {
        logger.error("Error making move:", error);
        socket.emit("error", {
          code: "MOVE_ERROR",
          message: error.message,
        });
      }
    });

    // Pause game
    socket.on("pause_game", async (data: { game_id: string }) => {
      try {
        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        const pausedGame = await gameService.pauseGame(data.game_id, sessionUserId);
        io.to(`game:${data.game_id}`).emit("game_paused", pausedGame);
        scheduleActiveGamesBroadcast();

        logger.info(`Game ${data.game_id} paused by user ${sessionUserId}`);
      } catch (error: any) {
        logger.error("Error pausing game:", error);
        socket.emit("error", {
          code: "PAUSE_GAME_ERROR",
          message: error.message,
        });
      }
    });

    // Resume game
    socket.on("resume_game", async (data: { game_id: string }) => {
      try {
        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        const resumedGame = await gameService.resumeGame(data.game_id, sessionUserId);
        io.to(`game:${data.game_id}`).emit("game_resumed", resumedGame);
        scheduleActiveGamesBroadcast();

        logger.info(`Game ${data.game_id} resumed by user ${sessionUserId}`);
      } catch (error: any) {
        logger.error("Error resuming game:", error);
        socket.emit("error", {
          code: "RESUME_GAME_ERROR",
          message: error.message,
        });
      }
    });

    // Offer draw
    socket.on("offer_draw", async (data: { game_id: string }) => {
      try {
        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        const game = await gameService.offerDraw(data.game_id, sessionUserId);
        io.to(`game:${data.game_id}`).emit("draw_offered", {
          game_id: data.game_id,
          offered_by: sessionUserId,
        });

        logger.info(`Draw offered in game ${data.game_id} by user ${sessionUserId}`);
      } catch (error: any) {
        logger.error("Error offering draw:", error);
        socket.emit("error", {
          code: "OFFER_DRAW_ERROR",
          message: error.message,
        });
      }
    });

    // Accept draw
    socket.on("accept_draw", async (data: { game_id: string }) => {
      try {
        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        const game = await gameService.acceptDraw(data.game_id, sessionUserId);
        io.to(`game:${data.game_id}`).emit("draw_accepted", game);
        scheduleActiveGamesBroadcast();

        logger.info(`Draw accepted in game ${data.game_id} by user ${sessionUserId}`);
      } catch (error: any) {
        logger.error("Error accepting draw:", error);
        socket.emit("error", {
          code: "ACCEPT_DRAW_ERROR",
          message: error.message,
        });
      }
    });

    // Decline draw
    socket.on("decline_draw", async (data: { game_id: string }) => {
      try {
        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        const game = await gameService.declineDraw(data.game_id, sessionUserId);
        io.to(`game:${data.game_id}`).emit("draw_declined", {
          game_id: data.game_id,
        });

        logger.info(`Draw declined in game ${data.game_id} by user ${sessionUserId}`);
      } catch (error: any) {
        logger.error("Error declining draw:", error);
        socket.emit("error", {
          code: "DECLINE_DRAW_ERROR",
          message: error.message,
        });
      }
    });

    // Request rematch
    socket.on("request_rematch", async (data: { game_id: string }) => {
      try {
        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        const game = await gameService.getGame(data.game_id);
        if (!game) {
          socket.emit("error", {
            code: "REMATCH_ERROR",
            message: "Game not found",
          });
          return;
        }

        // Only allow rematch for completed competitive games
        if (game.game_mode !== "competitive" || game.status !== "completed") {
          socket.emit("error", {
            code: "REMATCH_ERROR",
            message: "Rematch only available for completed competitive games",
          });
          return;
        }

        // Verify user is a player in this game
        if (game.player1_id !== sessionUserId && game.player2_id !== sessionUserId) {
          socket.emit("error", {
            code: "REMATCH_ERROR",
            message: "You are not a player in this game",
          });
          return;
        }

        // Broadcast rematch request to opponent
        io.to(`game:${data.game_id}`).emit("rematch_requested", {
          game_id: data.game_id,
          requested_by: sessionUserId,
          rule_type: game.rule_type,
          stake: game.stake,
        });

        logger.info(`Rematch requested in game ${data.game_id} by user ${sessionUserId}`);
      } catch (error: any) {
        logger.error("Error requesting rematch:", error);
        socket.emit("error", {
          code: "REMATCH_ERROR",
          message: error.message,
        });
      }
    });

    // Accept rematch
    socket.on("accept_rematch", async (data: { game_id: string }) => {
      try {
        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        const oldGame = await gameService.getGame(data.game_id);
        if (!oldGame) {
          socket.emit("error", {
            code: "REMATCH_ERROR",
            message: "Game not found",
          });
          return;
        }

        // Verify user is a player in this game
        if (oldGame.player1_id !== sessionUserId && oldGame.player2_id !== sessionUserId) {
          socket.emit("error", {
            code: "REMATCH_ERROR",
            message: "You are not a player in this game",
          });
          return;
        }

        // Determine the opponent
        const opponentId = oldGame.player1_id === sessionUserId ? oldGame.player2_id : oldGame.player1_id;
        if (!opponentId) {
          socket.emit("error", {
            code: "REMATCH_ERROR",
            message: "Opponent not found",
          });
          return;
        }

        // Create new game with same settings
        const newGame = await gameService.createGame(oldGame.player1_id, {
          rule_type: oldGame.rule_type,
          stake: oldGame.stake,
          matchmaking_type: "invite" as any,
          game_mode: "competitive" as any,
        });

        // Join the opponent to the new game
        const matchedGame = await gameService.joinGame(opponentId, {
          game_id: newGame.id,
        });

        // Get sockets for both players
        const player1Socket = Array.from(io.sockets.sockets.values()).find(
          s => (s as AuthenticatedSocket).userId === oldGame.player1_id
        );
        const player2Socket = Array.from(io.sockets.sockets.values()).find(
          s => (s as AuthenticatedSocket).userId === opponentId
        );

        // Have both players join the new game room
        if (player1Socket) {
          await player1Socket.join(`game:${matchedGame.id}`);
          await player1Socket.leave(`game:${data.game_id}`);
        }
        if (player2Socket) {
          await player2Socket.join(`game:${matchedGame.id}`);
          await player2Socket.leave(`game:${data.game_id}`);
        }

        // Emit rematch accepted and game matched events
        io.to(`game:${matchedGame.id}`).emit("rematch_accepted", matchedGame);

        // Start the new game
        const startedGame = await gameService.startGame(matchedGame.id);
        io.to(`game:${matchedGame.id}`).emit("game_started", startedGame);

        scheduleActiveGamesBroadcast();

        logger.info(`Rematch accepted for game ${data.game_id}, new game created: ${matchedGame.id}`);
      } catch (error: any) {
        logger.error("Error accepting rematch:", error);
        socket.emit("error", {
          code: "REMATCH_ERROR",
          message: error.message,
        });
      }
    });

    // Decline rematch
    socket.on("decline_rematch", async (data: { game_id: string }) => {
      try {
        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        const game = await gameService.getGame(data.game_id);
        if (!game) {
          socket.emit("error", {
            code: "REMATCH_ERROR",
            message: "Game not found",
          });
          return;
        }

        // Verify user is a player in this game
        if (game.player1_id !== sessionUserId && game.player2_id !== sessionUserId) {
          socket.emit("error", {
            code: "REMATCH_ERROR",
            message: "You are not a player in this game",
          });
          return;
        }

        io.to(`game:${data.game_id}`).emit("rematch_declined", {
          game_id: data.game_id,
        });

        logger.info(`Rematch declined in game ${data.game_id} by user ${sessionUserId}`);
      } catch (error: any) {
        logger.error("Error declining rematch:", error);
        socket.emit("error", {
          code: "REMATCH_ERROR",
          message: error.message,
        });
      }
    });

    // Leave game
    socket.on("leave_game", async (data: { game_id: string }) => {
      try {
        await socket.leave(`game:${data.game_id}`);
        // Reduced logging: Removed leave game log to reduce log volume
      } catch (error: any) {
        logger.error("Error leaving game:", error);
      }
    });

    // Forfeit game (competitive mode only)
    socket.on("forfeit_game", async (data: { game_id: string }) => {
      try {
        const game = await gameService.getGame(data.game_id);

        if (!game) {
          logger.error(`Forfeit failed: Game ${data.game_id} not found`);
          socket.emit("error", { code: "GAME_NOT_FOUND", message: "Game not found" });
          return;
        }

        // Only allow forfeits for competitive games in playing status
        if (game.game_mode !== "competitive" || game.status !== "playing") {
          logger.warn(`Forfeit rejected: Game ${data.game_id} is not a competitive game in play (mode: ${game.game_mode}, status: ${game.status})`);
          return;
        }

        // Determine the opponent (winner)
        const forfeitingPlayerId = userId;
        let winnerId: string;

        if (game.player1_id === forfeitingPlayerId) {
          winnerId = game.player2_id!;
        } else if (game.player2_id === forfeitingPlayerId) {
          winnerId = game.player1_id;
        } else {
          logger.error(`Forfeit failed: User ${userId} is not a player in game ${data.game_id}`);
          socket.emit("error", { code: "NOT_A_PLAYER", message: "You are not a player in this game" });
          return;
        }

        // End the game with opponent as winner
        const updatedGame = await gameService.endGame(data.game_id, winnerId);
        logger.info(`Game ${data.game_id} forfeited by ${forfeitingPlayerId}, winner: ${winnerId}`);

        // Notify all players in the game room that the game has ended
        io.to(`game:${data.game_id}`).emit("game_ended", updatedGame);

        // Attempt automatic settlement for competitive games
        attemptAutoSettlement(updatedGame, io);

        // Leave the game room
        await socket.leave(`game:${data.game_id}`);

      } catch (error: any) {
        logger.error("Error forfeiting game:", error);
        socket.emit("error", { code: "FORFEIT_ERROR", message: "Failed to forfeit game" });
      }
    });

    // Chat message (competitive mode only)
    socket.on("chat_message", async (data: { game_id: string; message: string }) => {
      try {
        const game = await gameService.getGame(data.game_id);

        if (!game) {
          logger.error(`Chat message failed: Game ${data.game_id} not found`);
          return;
        }

        // Only allow chat in competitive games
        if (game.game_mode !== "competitive") {
          logger.warn(`Chat message rejected: Game ${data.game_id} is not competitive`);
          return;
        }

        // Verify user is a player in this game
        if (game.player1_id !== userId && game.player2_id !== userId) {
          logger.warn(`Chat message rejected: User ${userId} is not a player in game ${data.game_id}`);
          return;
        }

        // Sanitize and validate message
        const sanitizedMessage = data.message.trim().substring(0, 500);
        if (!sanitizedMessage) {
          return;
        }

        // Get sender name (use first 8 chars of user ID as fallback)
        const senderName = userId.substring(0, 8);

        // Broadcast message to all players in the game room
        const chatMessage = {
          id: `${Date.now()}-${userId}`,
          sender_id: userId,
          sender_name: senderName,
          message: sanitizedMessage,
          timestamp: Date.now(),
        };

        io.to(`game:${data.game_id}`).emit("chat_message", chatMessage);
        logger.info(`Chat message sent in game ${data.game_id} by ${userId}`);

      } catch (error: any) {
        logger.error("Error handling chat message:", error);
      }
    });

    // Handle game created on-chain notification from frontend
    socket.on("game_created_on_chain", async (data: { game_id: string; tx_hash: string; contract_game_id: string }) => {
      try {
        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          logger.warn("game_created_on_chain without authentication");
          return;
        }

        logger.info(`Game created on-chain: ${data.game_id} | tx_hash: ${data.tx_hash} | contract_game_id: ${data.contract_game_id}`);

        // Update game with contract_game_id
        await gameService.updateContractGameId(data.game_id, data.contract_game_id);

        // Fetch the game to validate it exists and user is a player
        const game = await gameService.getGame(data.game_id);
        if (!game) {
          logger.warn(`Game not found for on-chain creation: ${data.game_id}`);
          socket.emit("error", {
            code: "GAME_NOT_FOUND",
            message: "Game not found",
          });
          return;
        }

        // Validate user is a player in this game
        if (game.player1_id !== sessionUserId && game.player2_id !== sessionUserId) {
          logger.warn(`User ${sessionUserId} not authorized for game ${data.game_id}`);
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authorized for this game",
          });
          return;
        }

        // Mark game as on-chain created
        logger.info(`Game ${data.game_id} registered on-chain with tx_hash: ${data.tx_hash}`);

        // Now that game is created on-chain, add to matchmaking queue if auto-match
        if (game.game_mode === "competitive" && game.matchmaking_type === "auto") {
          logger.info(`Adding game ${game.id} to matchmaking queue after on-chain creation`);
          await matchmakingService.addToQueue(
            game.id,
            game.rule_type as RuleType,
            game.stake,
            socket.id,
            sessionUserId
          );
          // Broadcast updated active games
          scheduleActiveGamesBroadcast();
        }

      } catch (error: any) {
        logger.error("Error handling game_created_on_chain:", error);
        socket.emit("error", {
          code: "ON_CHAIN_CREATION_ERROR",
          message: error.message || "Failed to register on-chain game creation",
        });
      }
    });

    // Handle game joined on-chain notification from frontend
    socket.on("game_joined_on_chain", async (data: { game_id: string; tx_hash: string }) => {
      try {
        const sessionUserId = socket.userId;
        if (!sessionUserId) {
          logger.warn("game_joined_on_chain without authentication");
          return;
        }

        logger.info(`Game joined on-chain: ${data.game_id} | tx_hash: ${data.tx_hash}`);

        // Fetch the game to validate it exists and user is a player
        const game = await gameService.getGame(data.game_id);
        if (!game) {
          logger.warn(`Game not found for on-chain join: ${data.game_id}`);
          socket.emit("error", {
            code: "GAME_NOT_FOUND",
            message: "Game not found",
          });
          return;
        }

        // Validate user is a player in this game
        if (game.player1_id !== sessionUserId && game.player2_id !== sessionUserId) {
          logger.warn(`User ${sessionUserId} not authorized for game ${data.game_id}`);
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authorized for this game",
          });
          return;
        }

        // Note: Storing tx_hash may require a database schema update
        logger.info(`Game ${data.game_id} join registered on-chain with tx_hash: ${data.tx_hash}`);

      } catch (error: any) {
        logger.error("Error handling game_joined_on_chain:", error);
        socket.emit("error", {
          code: "ON_CHAIN_JOIN_ERROR",
          message: error.message || "Failed to register on-chain game join",
        });
      }
    });

    // Disconnect with proper cleanup
    socket.on("disconnect", async (reason) => {
      try {
        // Remove from matchmaking queue
        matchmakingService.removeEntriesForSocket(socket.id);
        scheduleActiveGamesBroadcast();

        // Log all disconnects at debug level for debugging, but only warn at console for abnormal ones
        logger.info(`Client disconnected: ${socket.id} | Reason: ${reason}`);

        // Notify other players in competitive games that this player disconnected
        // Socket.rooms contains all rooms this socket is in (including game rooms)
        const gameRooms = Array.from(socket.rooms).filter(room => room.startsWith("game:"));

        for (const room of gameRooms) {
          const gameId = room.replace("game:", "");

          try {
            const game = await gameService.getGame(gameId);

            // Only notify for competitive games that are still active
            if (game && game.game_mode === "competitive" &&
              (game.status === "playing" || game.status === "matched")) {
              // Broadcast to all OTHER players in the room
              socket.to(room).emit("player_disconnected", userId);
            }
          } catch (error) {
            logger.error(`Error notifying player disconnect for game ${gameId}:`, error);
          }
        }

        // Cleanup socket resources
        socket.removeAllListeners();

        // Leave all rooms (manually since leaveAll is private)
        const roomsArray = Array.from(socket.rooms);
        for (const room of roomsArray) {
          if (room !== socket.id) {
            socket.leave(room);
          }
        }
      } catch (error) {
        logger.error(`Error during socket disconnect cleanup: ${socket.id}`, error);
      }
    });
  });

  logger.info("Socket.IO handlers initialized");
}
