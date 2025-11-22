import { GameEngine } from "@onchain-checkers/game-engine";
import { ChessEngine } from "@onchain-checkers/chess-engine";
import type {
  BoardState,
  Move,
  PlayerColor,
  AIDifficulty,
  Position,
  Piece,
  PieceType,
  ChessBoardState,
  ChessMove,
  ChessPiece,
} from "@onchain-checkers/shared-types";
import { ChessPieceType } from "@onchain-checkers/shared-types";
import { createLogger } from "../utils/logger";

const logger = createLogger("AIService");

export class AIService {
  /**
   * Check if memory usage is critically high and adjust difficulty accordingly
   * Returns the adjusted difficulty level
   * BALANCED: Only downgrades at 90% to preserve gameplay quality
   */
  private getMemoryAwareDifficulty(requestedDifficulty: AIDifficulty): AIDifficulty {
    const memUsage = process.memoryUsage();
    const heapPercentage = (memUsage.heapUsed / memUsage.heapTotal) * 100;

    // Only downgrade if memory usage is critically high (90%+)
    // At 85% we reduce depth instead (see getHardMove)
    if (heapPercentage > 90) {
      if (requestedDifficulty === "hard") {
        logger.warn(`⚠️ Memory usage critical (${Math.round(heapPercentage)}%) - Downgrading AI from hard to medium`);
        return "medium" as AIDifficulty;
      } else if (requestedDifficulty === "medium") {
        logger.warn(`⚠️ Memory usage critical (${Math.round(heapPercentage)}%) - Downgrading AI from medium to easy`);
        return "easy" as AIDifficulty;
      }
    }

    return requestedDifficulty;
  }

  /**
   * Get AI move based on difficulty level
   * MEMORY AWARE: Automatically adjusts difficulty based on available memory
   */
  getAIMove(
    engine: GameEngine,
    board: BoardState,
    aiColor: PlayerColor,
    difficulty: AIDifficulty
  ): Move | null {
    const allMoves = engine.getAllPlayerMoves(board, aiColor);

    if (allMoves.length === 0) {
      logger.warn(`No legal moves available for AI (${aiColor})`);
      return null;
    }

    // Adjust difficulty based on available memory
    const adjustedDifficulty = this.getMemoryAwareDifficulty(difficulty);

    switch (adjustedDifficulty) {
      case "easy":
        return this.getEasyMove(allMoves);
      case "medium":
        return this.getMediumMove(engine, board, allMoves, aiColor);
      case "hard":
        return this.getHardMove(engine, board, allMoves, aiColor);
      default:
        return this.getEasyMove(allMoves);
    }
  }

  /**
   * Easy difficulty - Random move selection
   */
  private getEasyMove(moves: Move[]): Move {
    const randomIndex = Math.floor(Math.random() * moves.length);
    return moves[randomIndex];
  }

  /**
   * Medium difficulty - Prioritize captures and basic tactics
   */
  private getMediumMove(
    engine: GameEngine,
    board: BoardState,
    moves: Move[],
    aiColor: PlayerColor
  ): Move {
    // Prioritize moves with captures
    const captureMoves = moves.filter(
      (move) => move.captures && move.captures.length > 0
    );

    if (captureMoves.length > 0) {
      // Among capture moves, prefer the one that captures the most pieces
      captureMoves.sort(
        (a, b) => (b.captures?.length || 0) - (a.captures?.length || 0)
      );
      return captureMoves[0];
    }

    // If no captures, evaluate moves by basic heuristics
    const scoredMoves = moves.map((move) => ({
      move,
      score: this.evaluateMoveSimple(engine, board, move, aiColor),
    }));

    // Sort by score and pick the best
    scoredMoves.sort((a, b) => b.score - a.score);

    // Add some randomness - pick from top 3 moves
    const topMoves = scoredMoves.slice(0, Math.min(3, scoredMoves.length));
    const randomTopIndex = Math.floor(Math.random() * topMoves.length);

    return topMoves[randomTopIndex].move;
  }

  /**
   * Hard difficulty - Minimax with alpha-beta pruning
   * BALANCED: Adaptive depth based on move count and memory
   */
  private getHardMove(
    engine: GameEngine,
    board: BoardState,
    moves: Move[],
    aiColor: PlayerColor
  ): Move {
    // ADAPTIVE DEPTH: Use depth 4 when possible, depth 3 when move count is high
    // This balances performance with gameplay quality
    let depth = 4;

    // If there are many moves, reduce depth to prevent memory explosion
    // Typical mid-game has 7-12 moves, so 20+ is unusually high
    if (moves.length > 20) {
      depth = 3;
    }

    // Check memory usage - if critical, reduce depth
    const memUsage = process.memoryUsage();
    const heapPercentage = (memUsage.heapUsed / memUsage.heapTotal) * 100;
    if (heapPercentage > 85) {
      depth = 3;
      logger.warn(`⚠️ Memory usage critical (${Math.round(heapPercentage)}%) - Reducing AI depth to 3`);
    }

    let bestMove = moves[0];
    let bestScore = -Infinity;
    let alpha = -Infinity;
    const beta = Infinity;

    // OPTIMIZATION: Order moves to improve pruning (captures first, then kings, then advanced pieces)
    const orderedMoves = this.orderCheckersMove(moves);

    for (const move of orderedMoves) {
      const newBoard = engine.applyMove(board, move, aiColor);
      if (!newBoard) continue;

      const score = this.minimax(
        engine,
        newBoard,
        depth - 1,
        false,
        aiColor,
        alpha,
        beta
      );

      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }

      alpha = Math.max(alpha, score);

      // Early exit if we found a winning move
      if (alpha >= 9000) break;
    }

    return bestMove;
  }

  /**
   * Order checkers moves for better alpha-beta pruning
   */
  private orderCheckersMove(moves: Move[]): Move[] {
    return moves.sort((a, b) => {
      // Prioritize captures
      const aCaptures = a.captures?.length || 0;
      const bCaptures = b.captures?.length || 0;
      return bCaptures - aCaptures;
    });
  }

  /**
   * Minimax algorithm with alpha-beta pruning
   * BALANCED: Smart pruning with move ordering, no artificial move limits
   */
  private minimax(
    engine: GameEngine,
    board: BoardState,
    depth: number,
    isMaximizing: boolean,
    aiColor: PlayerColor,
    alpha: number,
    beta: number
  ): number {
    // Base case - evaluate position
    if (depth === 0) {
      return this.evaluatePosition(board, aiColor);
    }

    const currentColor = isMaximizing
      ? aiColor
      : aiColor === "red"
      ? ("black" as PlayerColor)
      : ("red" as PlayerColor);

    const moves = engine.getAllPlayerMoves(board, currentColor);

    // If no moves, it's a loss for current player
    if (moves.length === 0) {
      return isMaximizing ? -10000 : 10000;
    }

    // IMPROVED: Order moves for better pruning (captures first) instead of limiting
    // This allows alpha-beta to prune more efficiently without missing good moves
    const orderedMoves = this.orderCheckersMove(moves);

    if (isMaximizing) {
      let maxScore = -Infinity;
      for (const move of orderedMoves) {
        const newBoard = engine.applyMove(board, move, currentColor);
        if (!newBoard) continue;

        const score = this.minimax(
          engine,
          newBoard,
          depth - 1,
          false,
          aiColor,
          alpha,
          beta
        );

        maxScore = Math.max(maxScore, score);
        alpha = Math.max(alpha, score);

        if (beta <= alpha) break; // Alpha-beta pruning
      }
      return maxScore;
    } else {
      let minScore = Infinity;
      for (const move of orderedMoves) {
        const newBoard = engine.applyMove(board, move, currentColor);
        if (!newBoard) continue;

        const score = this.minimax(
          engine,
          newBoard,
          depth - 1,
          true,
          aiColor,
          alpha,
          beta
        );

        minScore = Math.min(minScore, score);
        beta = Math.min(beta, score);

        if (beta <= alpha) break; // Alpha-beta pruning
      }
      return minScore;
    }
  }

  /**
   * Simple move evaluation for medium difficulty
   */
  private evaluateMoveSimple(
    engine: GameEngine,
    board: BoardState,
    move: Move,
    aiColor: PlayerColor
  ): number {
    let score = 0;

    // Prefer moves that capture pieces
    if (move.captures && move.captures.length > 0) {
      score += move.captures.length * 100;
    }

    // Prefer advancing pieces
    const piece = this.getPieceAt(board, move.from);
    if (piece) {
      // Moving forward is good
      const direction = aiColor === "red" ? 1 : -1;
      const rowDiff = (move.to.row - move.from.row) * direction;
      score += rowDiff * 5;

      // Center control is good
      const centerDistance =
        Math.abs(move.to.col - board.boardSize / 2) +
        Math.abs(move.to.row - board.boardSize / 2);
      score -= centerDistance * 2;
    }

    return score;
  }

  /**
   * Evaluate board position for hard difficulty
   */
  private evaluatePosition(board: BoardState, aiColor: PlayerColor): number {
    const opponentColor =
      aiColor === "red" ? ("black" as PlayerColor) : ("red" as PlayerColor);

    let score = 0;

    // Count pieces and their values
    const aiPieces = this.getPiecesByColor(board, aiColor);
    const opponentPieces = this.getPiecesByColor(board, opponentColor);

    // Basic material count
    for (const piece of aiPieces) {
      score += piece.type === "king" ? 30 : 10;

      // Position bonus - advanced pieces are better
      const direction = aiColor === "red" ? 1 : -1;
      score += piece.position.row * direction * 0.5;
    }

    for (const piece of opponentPieces) {
      score -= piece.type === "king" ? 30 : 10;

      // Position penalty for opponent's advanced pieces
      const direction = opponentColor === "red" ? 1 : -1;
      score -= piece.position.row * direction * 0.5;
    }

    // Bonus for piece count advantage
    score += (aiPieces.length - opponentPieces.length) * 5;

    return score;
  }

  /**
   * Helper to get piece at position
   */
  private getPieceAt(board: BoardState, position: Position): Piece | null {
    return (
      board.pieces.find(
        (p) => p.position.row === position.row && p.position.col === position.col
      ) || null
    );
  }

  /**
   * Helper to get all pieces of a color
   */
  private getPiecesByColor(board: BoardState, color: PlayerColor): Piece[] {
    return board.pieces.filter((p) => p.color === color);
  }
}

const chessLogger = createLogger("ChessAIService");

/**
 * Chess AI Service - Implements minimax with alpha-beta pruning for chess
 */
export class ChessAIService {
  /**
   * Check if memory usage is critically high and adjust difficulty accordingly
   * Returns the adjusted difficulty level
   * BALANCED: Only downgrades at 90% to preserve gameplay quality
   */
  private getMemoryAwareDifficulty(requestedDifficulty: AIDifficulty): AIDifficulty {
    const memUsage = process.memoryUsage();
    const heapPercentage = (memUsage.heapUsed / memUsage.heapTotal) * 100;

    // Only downgrade if memory usage is critically high (90%+)
    if (heapPercentage > 90) {
      if (requestedDifficulty === "hard") {
        chessLogger.warn(`⚠️ Memory usage critical (${Math.round(heapPercentage)}%) - Downgrading Chess AI from hard to medium`);
        return "medium" as AIDifficulty;
      } else if (requestedDifficulty === "medium") {
        chessLogger.warn(`⚠️ Memory usage critical (${Math.round(heapPercentage)}%) - Downgrading Chess AI from medium to easy`);
        return "easy" as AIDifficulty;
      }
    }

    return requestedDifficulty;
  }

  // Standard piece values in centipawns
  private readonly PIECE_VALUES: Record<ChessPieceType, number> = {
    [ChessPieceType.PAWN]: 100,
    [ChessPieceType.KNIGHT]: 320,
    [ChessPieceType.BISHOP]: 330,
    [ChessPieceType.ROOK]: 500,
    [ChessPieceType.QUEEN]: 900,
    [ChessPieceType.KING]: 20000,
  };

  // Piece-square tables for positional evaluation
  // Values are from white's perspective (row 0 = rank 8)
  private readonly PAWN_TABLE = [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ];

  private readonly KNIGHT_TABLE = [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ];

  private readonly BISHOP_TABLE = [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ];

  private readonly ROOK_TABLE = [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ];

  private readonly QUEEN_TABLE = [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ];

  private readonly KING_MIDDLE_TABLE = [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20,
  ];

  /**
   * Get AI move based on difficulty level
   * MEMORY AWARE: Automatically adjusts difficulty based on available memory
   */
  getAIMove(
    engine: ChessEngine,
    board: ChessBoardState,
    aiColor: PlayerColor,
    difficulty: AIDifficulty
  ): ChessMove | null {
    const allMoves = engine.getAllPlayerMoves(board, aiColor);

    if (allMoves.length === 0) {
      chessLogger.warn(`No legal moves available for Chess AI (${aiColor})`);
      return null;
    }

    // Adjust difficulty based on available memory
    const adjustedDifficulty = this.getMemoryAwareDifficulty(difficulty);

    switch (adjustedDifficulty) {
      case "easy":
        return this.getEasyMove(allMoves);
      case "medium":
        return this.getMediumMove(engine, board, allMoves, aiColor);
      case "hard":
        return this.getHardMove(engine, board, allMoves, aiColor);
      default:
        return this.getEasyMove(allMoves);
    }
  }

  /**
   * Easy difficulty - Random move with slight preference for captures
   */
  private getEasyMove(moves: ChessMove[]): ChessMove {
    // 30% chance to prefer captures if available
    const captureMoves = moves.filter(
      (move) => move.captures && move.captures.length > 0
    );

    if (captureMoves.length > 0 && Math.random() < 0.3) {
      const randomIndex = Math.floor(Math.random() * captureMoves.length);
      return captureMoves[randomIndex];
    }

    const randomIndex = Math.floor(Math.random() * moves.length);
    return moves[randomIndex];
  }

  /**
   * Medium difficulty - Basic evaluation with depth 3
   */
  private getMediumMove(
    engine: ChessEngine,
    board: ChessBoardState,
    moves: ChessMove[],
    aiColor: PlayerColor
  ): ChessMove {
    const depth = 3;
    let bestMove = moves[0];
    let bestScore = -Infinity;

    for (const move of moves) {
      const newBoard = engine.applyMoveToBoard(board, move);
      const score = this.minimax(
        engine,
        newBoard,
        depth - 1,
        false,
        aiColor,
        -Infinity,
        Infinity
      );

      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
    }

    return bestMove;
  }

  /**
   * Hard difficulty - Full evaluation with adaptive depth and alpha-beta pruning
   * BALANCED: Uses depth 4 when possible, adapts based on position complexity
   */
  private getHardMove(
    engine: ChessEngine,
    board: ChessBoardState,
    moves: ChessMove[],
    aiColor: PlayerColor
  ): ChessMove {
    // ADAPTIVE DEPTH: Chess has more moves per position than checkers
    // Use depth 3-4 based on position complexity
    let depth = 3;

    // In endgame (few pieces), we can search deeper
    const pieceCount = board.pieces.length;
    if (pieceCount <= 10) {
      depth = 4; // Endgame - can afford deeper search
    } else if (moves.length <= 25) {
      depth = 4; // Opening or simple position
    }

    // Check memory usage - if critical, stay at depth 3
    const memUsage = process.memoryUsage();
    const heapPercentage = (memUsage.heapUsed / memUsage.heapTotal) * 100;
    if (heapPercentage > 85) {
      depth = 3;
      chessLogger.warn(`⚠️ Memory usage critical (${Math.round(heapPercentage)}%) - Using depth 3 for Chess AI`);
    }

    let bestMove = moves[0];
    let bestScore = -Infinity;
    let alpha = -Infinity;
    const beta = Infinity;

    // Order moves for better pruning (captures first)
    const orderedMoves = this.orderMoves(moves);

    for (const move of orderedMoves) {
      const newBoard = engine.applyMoveToBoard(board, move);
      const score = this.minimax(
        engine,
        newBoard,
        depth - 1,
        false,
        aiColor,
        alpha,
        beta
      );

      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }

      alpha = Math.max(alpha, score);

      // Early exit if we found a winning move
      if (alpha >= 90000) break;
    }

    return bestMove;
  }

  /**
   * Order moves for better alpha-beta pruning (captures and checks first)
   */
  private orderMoves(moves: ChessMove[]): ChessMove[] {
    return moves.sort((a, b) => {
      // Captures first
      const aCapture = a.captures && a.captures.length > 0 ? 1 : 0;
      const bCapture = b.captures && b.captures.length > 0 ? 1 : 0;
      if (aCapture !== bCapture) return bCapture - aCapture;

      // Promotions second
      const aPromo = a.promotion ? 1 : 0;
      const bPromo = b.promotion ? 1 : 0;
      return bPromo - aPromo;
    });
  }

  /**
   * Minimax algorithm with alpha-beta pruning
   * BALANCED: Smart move ordering for efficient pruning
   */
  private minimax(
    engine: ChessEngine,
    board: ChessBoardState,
    depth: number,
    isMaximizing: boolean,
    aiColor: PlayerColor,
    alpha: number,
    beta: number
  ): number {
    // Base case - evaluate position
    if (depth === 0) {
      return this.evaluatePosition(engine, board, aiColor);
    }

    const currentColor = isMaximizing
      ? aiColor
      : aiColor === "red"
      ? ("black" as PlayerColor)
      : ("red" as PlayerColor);

    const moves = engine.getAllPlayerMoves(board, currentColor);

    // Check for game end
    if (moves.length === 0) {
      const inCheck = engine.isKingInCheck(board, currentColor);
      if (inCheck) {
        // Checkmate - return large score adjusted by depth to prefer faster mates
        return isMaximizing ? -100000 + depth : 100000 - depth;
      }
      // Stalemate
      return 0;
    }

    // Order moves for better pruning instead of limiting
    const orderedMoves = this.orderMoves(moves);

    if (isMaximizing) {
      let maxScore = -Infinity;
      for (const move of orderedMoves) {
        const newBoard = engine.applyMoveToBoard(board, move);
        const score = this.minimax(
          engine,
          newBoard,
          depth - 1,
          false,
          aiColor,
          alpha,
          beta
        );

        maxScore = Math.max(maxScore, score);
        alpha = Math.max(alpha, score);

        if (beta <= alpha) break; // Alpha-beta pruning
      }
      return maxScore;
    } else {
      let minScore = Infinity;
      for (const move of orderedMoves) {
        const newBoard = engine.applyMoveToBoard(board, move);
        const score = this.minimax(
          engine,
          newBoard,
          depth - 1,
          true,
          aiColor,
          alpha,
          beta
        );

        minScore = Math.min(minScore, score);
        beta = Math.min(beta, score);

        if (beta <= alpha) break; // Alpha-beta pruning
      }
      return minScore;
    }
  }

  /**
   * Evaluate board position for the AI
   */
  private evaluatePosition(
    engine: ChessEngine,
    board: ChessBoardState,
    aiColor: PlayerColor
  ): number {
    const opponentColor =
      aiColor === "red" ? ("black" as PlayerColor) : ("red" as PlayerColor);

    let score = 0;

    // Material and positional evaluation
    for (const piece of board.pieces) {
      const pieceValue = this.PIECE_VALUES[piece.type];
      const positionBonus = this.getPieceSquareBonus(piece, board);
      const totalValue = pieceValue + positionBonus;

      if (piece.color === aiColor) {
        score += totalValue;
      } else {
        score -= totalValue;
      }
    }

    // Mobility bonus
    const aiMoves = engine.getAllPlayerMoves(board, aiColor).length;
    const oppMoves = engine.getAllPlayerMoves(board, opponentColor).length;
    score += (aiMoves - oppMoves) * 5;

    // King safety - penalize if king is in check
    if (engine.isKingInCheck(board, aiColor)) {
      score -= 50;
    }
    if (engine.isKingInCheck(board, opponentColor)) {
      score += 50;
    }

    // Bishop pair bonus
    if (this.hasBishopPair(board, aiColor)) score += 30;
    if (this.hasBishopPair(board, opponentColor)) score -= 30;

    // Castling bonus - encourage castling
    const aiKing = engine.findKing(board, aiColor);
    if (aiKing && aiKing.hasMoved) {
      // Check if king is in a castled position
      if (aiColor === "red" && (aiKing.position.col === 6 || aiKing.position.col === 2)) {
        score += 30;
      } else if (aiColor === "black" && (aiKing.position.col === 6 || aiKing.position.col === 2)) {
        score += 30;
      }
    }

    return score;
  }

  /**
   * Get piece-square table bonus for a piece
   */
  private getPieceSquareBonus(piece: ChessPiece, _board: ChessBoardState): number {
    let table: number[];
    switch (piece.type) {
      case ChessPieceType.PAWN:
        table = this.PAWN_TABLE;
        break;
      case ChessPieceType.KNIGHT:
        table = this.KNIGHT_TABLE;
        break;
      case ChessPieceType.BISHOP:
        table = this.BISHOP_TABLE;
        break;
      case ChessPieceType.ROOK:
        table = this.ROOK_TABLE;
        break;
      case ChessPieceType.QUEEN:
        table = this.QUEEN_TABLE;
        break;
      case ChessPieceType.KING:
        table = this.KING_MIDDLE_TABLE;
        break;
      default:
        return 0;
    }

    // For black pieces, flip the table vertically
    let row = piece.position.row;
    if (piece.color === "black") {
      row = 7 - row;
    }

    const index = row * 8 + piece.position.col;
    return table[index];
  }

  /**
   * Check if a player has the bishop pair
   */
  private hasBishopPair(board: ChessBoardState, color: PlayerColor): boolean {
    const bishops = board.pieces.filter(
      (p) => p.color === color && p.type === ChessPieceType.BISHOP
    );
    return bishops.length >= 2;
  }
}
