import { Server, Socket } from "socket.io";
import { GameService } from "../services/GameService";
import { MatchmakingService } from "../services/MatchmakingService";
import { logger } from "../utils/logger";
import type {
  CreateGameRequest,
  JoinGameRequest,
  Move,
  ServerToClientEvents,
  ClientToServerEvents,
  Game,
} from "@onchain-checkers/shared-types";

const gameService = new GameService();

type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

export function setupSocketHandlers(io: Server) {
  const matchmakingService = new MatchmakingService(gameService, io);

  io.on("connection", (socket: TypedSocket) => {
    logger.info(`Client connected: ${socket.id}`);

    const userId = (socket as any).userId;
    const walletAddress = (socket as any).walletAddress;
    const farcasterId = (socket as any).farcasterID;

    socket.emit("session", {
      userId,
      walletAddress,
      farcasterId,
    });

    // Create game
    socket.on("create_game", async (data: CreateGameRequest) => {
      try {
        const sessionUserId = (socket as any).userId;
        if (!sessionUserId) {
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
          });
          return;
        }

        const game = await gameService.createGame(sessionUserId, data);

        await socket.join(`game:${game.id}`);
        socket.emit("game_created", game);

        if (data.matchmaking_type === "auto") {
          await matchmakingService.addToQueue(
            game.id,
            data.rule_type,
            data.stake,
            socket.id,
            sessionUserId
          );
        }

        logger.info(`Game created: ${game.id} by user ${sessionUserId}`);
      } catch (error: any) {
        logger.error("Error creating game:", error);
        socket.emit("error", {
          code: "CREATE_GAME_ERROR",
          message: error.message,
        });
      }
    });

    // Join game
    socket.on("join_game", async (data: JoinGameRequest) => {
      try {
        const sessionUserId = (socket as any).userId;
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

          logger.info(`Game ${game.id} started via invite code`);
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

          logger.info(`Game ${game.id} started with players`);
          return;
        }

        await socket.join(`game:${existingGame.id}`);
        socket.emit("game_joined", existingGame);

        if (existingGame.status === "playing") {
          socket.emit("game_started", existingGame as Game);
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
        const sessionUserId = (socket as any).userId;
        if (!sessionUserId) {
          socket.emit("error", {
            code: "UNAUTHORIZED",
            message: "User not authenticated",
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

          logger.info(`Game ${data.game_id} ended. Winner: ${result.winner}`);
        }
      } catch (error: any) {
        logger.error("Error making move:", error);
        socket.emit("error", {
          code: "MOVE_ERROR",
          message: error.message,
        });
      }
    });

    // Leave game
    socket.on("leave_game", async (data: { game_id: string }) => {
      try {
        await socket.leave(`game:${data.game_id}`);
        logger.info(`User left game: ${data.game_id}`);
      } catch (error: any) {
        logger.error("Error leaving game:", error);
      }
    });

    // Disconnect
    socket.on("disconnect", () => {
      matchmakingService.removeEntriesForSocket(socket.id);
      logger.info(`Client disconnected: ${socket.id}`);
      // TODO: Handle player disconnection and auto-forfeit
    });
  });

  logger.info("Socket.IO handlers initialized");
}
