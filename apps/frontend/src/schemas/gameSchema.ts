import { z } from "zod";
import {
  GameStatus,
  RuleType,
  GameMode,
  MatchmakingType,
  AIDifficulty,
  PlayerColor,
  PieceType,
  ChessPieceType,
} from "@playmate/shared-types";

export const positionSchema = z.object({
  row: z.number().int().min(0),
  col: z.number().int().min(0),
});

export const moveSchema = z.object({
  from: positionSchema,
  to: positionSchema,
  captures: z.array(positionSchema).optional(),
});

export const chessMoveSchema = moveSchema.extend({
  piece: z.nativeEnum(ChessPieceType),
  promotion: z.nativeEnum(ChessPieceType).optional(),
  isCastling: z.enum(["kingside", "queenside"]).optional(),
  isEnPassant: z.boolean().optional(),
  isCheck: z.boolean().optional(),
  isCheckmate: z.boolean().optional(),
  notation: z.string().optional(),
});

export const pieceSchema = z.object({
  color: z.nativeEnum(PlayerColor),
  type: z.nativeEnum(PieceType),
  position: positionSchema,
});

export const chessPieceSchema = z.object({
  color: z.nativeEnum(PlayerColor),
  type: z.nativeEnum(ChessPieceType),
  position: positionSchema,
  hasMoved: z.boolean().optional(),
});

export const boardStateSchema = z.object({
  pieces: z.array(pieceSchema),
  boardSize: z.number().int().positive(),
});

export const chessBoardStateSchema = z.object({
  pieces: z.array(chessPieceSchema),
  boardSize: z.literal(8),
  enPassantTarget: positionSchema.nullable().optional(),
  castlingRights: z.object({
    whiteKingSide: z.boolean(),
    whiteQueenSide: z.boolean(),
    blackKingSide: z.boolean(),
    blackQueenSide: z.boolean(),
  }),
  halfMoveClock: z.number().int().min(0),
  fullMoveNumber: z.number().int().positive(),
  positionHistory: z.array(z.string()).optional(),
});

export const createGameRequestSchema = z.object({
  rule_type: z.nativeEnum(RuleType),
  stake: z.string(),
  matchmaking_type: z.nativeEnum(MatchmakingType),
  game_mode: z.nativeEnum(GameMode).optional(),
  ai_difficulty: z.nativeEnum(AIDifficulty).optional(),
  contract_game_id: z.string().optional(),
  allowed_opponent: z.string().nullable().optional(),
});

export const joinGameRequestSchema = z.object({
  game_id: z.string().optional(),
  invite_code: z.string().optional(),
  rule_type: z.nativeEnum(RuleType).optional(),
  stake: z.string().optional(),
  contract_game_id: z.string().optional(),
  transaction_hash: z.string().optional(),
}).refine(
  (data) => data.game_id !== undefined || data.invite_code !== undefined,
  { message: "Either game_id or invite_code must be provided" }
);

export const gameStatusSchema = z.nativeEnum(GameStatus);

export type CreateGameRequest = z.infer<typeof createGameRequestSchema>;
export type JoinGameRequest = z.infer<typeof joinGameRequestSchema>;
export type Position = z.infer<typeof positionSchema>;
export type Move = z.infer<typeof moveSchema>;
export type ChessMove = z.infer<typeof chessMoveSchema>;
