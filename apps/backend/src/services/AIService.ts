import { GameEngine } from "@onchain-checkers/game-engine";
import type {
  BoardState,
  Move,
  PlayerColor,
  AIDifficulty,
  Position,
  Piece,
  PieceType,
} from "@onchain-checkers/shared-types";
import { createLogger } from "../utils/logger";

const logger = createLogger("AIService");

export class AIService {
  /**
   * Get AI move based on difficulty level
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

    switch (difficulty) {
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
   */
  private getHardMove(
    engine: GameEngine,
    board: BoardState,
    moves: Move[],
    aiColor: PlayerColor
  ): Move {
    const depth = 4; // Look ahead 4 moves (2 turns)
    let bestMove = moves[0];
    let bestScore = -Infinity;
    let alpha = -Infinity;
    const beta = Infinity;

    for (const move of moves) {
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
    }

    return bestMove;
  }

  /**
   * Minimax algorithm with alpha-beta pruning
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

    if (isMaximizing) {
      let maxScore = -Infinity;
      for (const move of moves) {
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
      for (const move of moves) {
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
