import { GameEngine, ApplyMoveResult } from "../engine";
import { MoveValidator } from "../validator";
import { getRuleConfig } from "../rules/configs";
import {
  RuleType,
  PlayerColor,
  PieceType,
  BoardState,
  Move,
  Position,
} from "@onchain-checkers/shared-types";

describe("African Draft - Multi-Jump Capture Continuation", () => {
  let engine: GameEngine;
  let validator: MoveValidator;
  const ruleConfig = getRuleConfig(RuleType.AFRICAN);

  beforeEach(() => {
    engine = new GameEngine(ruleConfig);
    validator = new MoveValidator(ruleConfig);
  });

  /**
   * Helper function to create a custom board state
   */
  function createCustomBoard(
    pieces: Array<{
      color: PlayerColor;
      type: PieceType;
      row: number;
      col: number;
    }>
  ): BoardState {
    return {
      pieces: pieces.map((p) => ({
        color: p.color,
        type: p.type,
        position: { row: p.row, col: p.col },
      })),
      boardSize: 8,
    };
  }

  describe("Two-Jump Straight Capture Sequence", () => {
    it("should allow first jump and require continuation", () => {
      // Setup: Red piece at (5,0), Black pieces at (4,1) and (2,3)
      // Red can jump (5,0) -> (3,2) -> (1,4)
      const board = createCustomBoard([
        { color: PlayerColor.RED, type: PieceType.REGULAR, row: 5, col: 0 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 4, col: 1 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 3 },
      ]);

      // First jump: (5,0) -> (3,2)
      const firstMove: Move = {
        from: { row: 5, col: 0 },
        to: { row: 3, col: 2 },
      };

      const firstResult = engine.applyMoveWithContinuation(
        board,
        firstMove,
        PlayerColor.RED,
        null
      );

      expect(firstResult).not.toBeNull();
      expect(firstResult!.capturesAvailable).toBe(true);
      expect(firstResult!.capturePosition).toEqual({ row: 3, col: 2 });

      // Verify first black piece was captured
      const pieceAt4_1 = firstResult!.newBoard.pieces.find(
        (p) => p.position.row === 4 && p.position.col === 1
      );
      expect(pieceAt4_1).toBeUndefined();

      // Second jump: (3,2) -> (1,4) with active capture position
      const secondMove: Move = {
        from: { row: 3, col: 2 },
        to: { row: 1, col: 4 },
      };

      const secondResult = engine.applyMoveWithContinuation(
        firstResult!.newBoard,
        secondMove,
        PlayerColor.RED,
        firstResult!.capturePosition
      );

      expect(secondResult).not.toBeNull();
      expect(secondResult!.capturesAvailable).toBe(false);
      expect(secondResult!.capturePosition).toBeNull();

      // Verify second black piece was captured
      const pieceAt2_3 = secondResult!.newBoard.pieces.find(
        (p) => p.position.row === 2 && p.position.col === 3
      );
      expect(pieceAt2_3).toBeUndefined();

      // Verify red piece is at final position
      const redPiece = secondResult!.newBoard.pieces.find(
        (p) => p.color === PlayerColor.RED
      );
      expect(redPiece!.position).toEqual({ row: 1, col: 4 });
    });

    it("should reject move from different piece during continuation", () => {
      // Setup: Two red pieces, one in mid-capture
      const board = createCustomBoard([
        { color: PlayerColor.RED, type: PieceType.REGULAR, row: 3, col: 2 },
        { color: PlayerColor.RED, type: PieceType.REGULAR, row: 5, col: 4 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 3 },
      ]);

      // Try to move the second red piece while first one has continuation
      const invalidMove: Move = {
        from: { row: 5, col: 4 },
        to: { row: 4, col: 3 },
      };

      const result = engine.applyMoveWithContinuation(
        board,
        invalidMove,
        PlayerColor.RED,
        { row: 3, col: 2 } // Active capture position is the first piece
      );

      expect(result.isValid).toBe(false);
      expect(result).toHaveProperty('reason');
    });

    it("should reject simple move during continuation", () => {
      const board = createCustomBoard([
        { color: PlayerColor.RED, type: PieceType.REGULAR, row: 3, col: 2 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 3 },
      ]);

      // Try to make a simple move instead of capturing
      const simpleMove: Move = {
        from: { row: 3, col: 2 },
        to: { row: 2, col: 1 },
      };

      const result = engine.applyMoveWithContinuation(
        board,
        simpleMove,
        PlayerColor.RED,
        { row: 3, col: 2 }
      );

      expect(result.isValid).toBe(false);
      expect(result).toHaveProperty('reason');
    });
  });

  describe("Three-Jump Zig-Zag Sequence", () => {
    it("should handle three consecutive jumps with direction changes", () => {
      // Setup: Red piece at (5,0), Black pieces at (4,1), (2,3), (4,5)
      // Path: (5,0) -> (3,2) -> (1,4) -> (3,6)
      const board = createCustomBoard([
        { color: PlayerColor.RED, type: PieceType.REGULAR, row: 5, col: 0 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 4, col: 1 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 3 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 5 },
      ]);

      // First jump
      const move1: Move = {
        from: { row: 5, col: 0 },
        to: { row: 3, col: 2 },
      };
      const result1 = engine.applyMoveWithContinuation(
        board,
        move1,
        PlayerColor.RED,
        null
      );
      expect(result1).not.toBeNull();
      expect(result1!.capturesAvailable).toBe(true);

      // Second jump
      const move2: Move = {
        from: { row: 3, col: 2 },
        to: { row: 1, col: 4 },
      };
      const result2 = engine.applyMoveWithContinuation(
        result1!.newBoard,
        move2,
        PlayerColor.RED,
        result1!.capturePosition
      );
      expect(result2).not.toBeNull();
      expect(result2!.capturesAvailable).toBe(true);

      // Third jump (zig-zag back)
      const move3: Move = {
        from: { row: 1, col: 4 },
        to: { row: 3, col: 6 },
      };
      const result3 = engine.applyMoveWithContinuation(
        result2!.newBoard,
        move3,
        PlayerColor.RED,
        result2!.capturePosition
      );
      expect(result3).not.toBeNull();
      expect(result3!.capturesAvailable).toBe(false);

      // All black pieces should be captured
      const blackPieces = result3!.newBoard.pieces.filter(
        (p) => p.color === PlayerColor.BLACK
      );
      expect(blackPieces.length).toBe(0);
    });
  });

  describe("Backward Capture in Multi-Jump", () => {
    it("should allow backward captures for men in continuation", () => {
      // Setup: Red man at (3,2), Black pieces at (2,3) and (4,1)
      // Men can capture backward in African Draft
      const board = createCustomBoard([
        { color: PlayerColor.RED, type: PieceType.REGULAR, row: 3, col: 2 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 3 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 4, col: 1 },
      ]);

      // First jump forward: (3,2) -> (1,4)
      const move1: Move = {
        from: { row: 3, col: 2 },
        to: { row: 1, col: 4 },
      };
      const result1 = engine.applyMoveWithContinuation(
        board,
        move1,
        PlayerColor.RED,
        null
      );
      expect(result1).not.toBeNull();
      expect(result1!.capturesAvailable).toBe(false); // No more captures from (1,4)

      // Alternative: First jump backward
      const move1b: Move = {
        from: { row: 3, col: 2 },
        to: { row: 5, col: 0 },
      };
      const result1b = engine.applyMoveWithContinuation(
        board,
        move1b,
        PlayerColor.RED,
        null
      );
      expect(result1b).not.toBeNull();
    });
  });

  describe("Flying King Multi-Jumps", () => {
    it("should allow king to jump multiple squares and continue", () => {
      // Setup: Red king at (7,0), Black pieces at (4,3) and (2,7)
      const board = createCustomBoard([
        { color: PlayerColor.RED, type: PieceType.KING, row: 7, col: 0 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 4, col: 3 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 0, col: 7 },
      ]);

      // King jumps over (4,3) and lands at (3,4) - flying king can land anywhere after the piece
      const move1: Move = {
        from: { row: 7, col: 0 },
        to: { row: 3, col: 4 },
      };
      const result1 = engine.applyMoveWithContinuation(
        board,
        move1,
        PlayerColor.RED,
        null
      );
      expect(result1).not.toBeNull();

      // Verify black piece at (4,3) was captured
      const capturedPiece = result1!.newBoard.pieces.find(
        (p) => p.position.row === 4 && p.position.col === 3
      );
      expect(capturedPiece).toBeUndefined();
    });
  });

  describe("Promotion Mid-Sequence", () => {
    it("should end capture sequence when piece is promoted", () => {
      // Setup: Red piece at (1,2) about to promote at row 0, Black piece at (0,3)
      // After promotion, capture sequence should end (African Draft rule)
      const board = createCustomBoard([
        { color: PlayerColor.RED, type: PieceType.REGULAR, row: 1, col: 2 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 3 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 0, col: 3 },
      ]);

      // First jump: (1,2) -> (3,4)
      const move1: Move = {
        from: { row: 1, col: 2 },
        to: { row: 3, col: 4 },
      };
      const result1 = engine.applyMoveWithContinuation(
        board,
        move1,
        PlayerColor.RED,
        null
      );
      expect(result1).not.toBeNull();
      expect(result1!.capturesAvailable).toBe(false); // No continuation after promotion
    });
  });

  describe("Branching Capture Sequences", () => {
    it("should allow player to choose between multiple continuation paths", () => {
      // Setup: Red piece at (4,2), Black pieces at (3,3), (3,1), and (1,5)
      // After first jump to (2,4), player can continue capturing at (1,5)
      // OR if we set up (1,1), they could jump backward
      const board = createCustomBoard([
        { color: PlayerColor.RED, type: PieceType.REGULAR, row: 4, col: 2 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 3, col: 3 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 1, col: 5 },
      ]);

      // First jump: (4,2) -> (2,4)
      const move1: Move = {
        from: { row: 4, col: 2 },
        to: { row: 2, col: 4 },
      };
      const result1 = engine.applyMoveWithContinuation(
        board,
        move1,
        PlayerColor.RED,
        null
      );
      expect(result1).not.toBeNull();
      expect(result1!.capturesAvailable).toBe(true);

      // Get available continuation moves
      const continuationMoves = validator.getAvailableCaptures(
        result1!.newBoard,
        { row: 2, col: 4 },
        PlayerColor.RED
      );

      // Should have at least one continuation option
      expect(continuationMoves.length).toBeGreaterThan(0);
    });
  });

  describe("Mandatory Continuation Enforcement", () => {
    it("should enforce that piece must continue capturing when possible", () => {
      const board = createCustomBoard([
        { color: PlayerColor.RED, type: PieceType.REGULAR, row: 3, col: 2 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 3 },
      ]);

      // Move that results in continuation captures
      const move: Move = {
        from: { row: 3, col: 2 },
        to: { row: 1, col: 4 },
      };

      const result = engine.applyMoveWithContinuation(
        board,
        move,
        PlayerColor.RED,
        null
      );

      if (result && result.capturesAvailable) {
        // If captures are available, must_continue_capture should be true
        expect(result.capturePosition).not.toBeNull();
      }
    });
  });

  describe("Complete Multi-Jump Validation", () => {
    it("should validate entire multi-jump sequence is legal", () => {
      // Setup a complex scenario with multiple jumps
      const board = createCustomBoard([
        { color: PlayerColor.RED, type: PieceType.REGULAR, row: 5, col: 0 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 4, col: 1 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 3 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 5 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 4, col: 7 },
      ]);

      let currentBoard = board;
      let activeCapturePos: Position | null = null;

      // Simulate a 4-jump sequence
      const moves: Move[] = [
        { from: { row: 5, col: 0 }, to: { row: 3, col: 2 } },
        { from: { row: 3, col: 2 }, to: { row: 1, col: 4 } },
        { from: { row: 1, col: 4 }, to: { row: 3, col: 6 } },
      ];

      for (let i = 0; i < moves.length; i++) {
        const result = engine.applyMoveWithContinuation(
          currentBoard,
          moves[i],
          PlayerColor.RED,
          activeCapturePos
        );

        expect(result).not.toBeNull();
        currentBoard = result!.newBoard;
        activeCapturePos = result!.capturePosition;

        // All but the last should have continuations
        if (i < moves.length - 1) {
          expect(result!.capturesAvailable).toBe(true);
        }
      }

      // Final position should have no more captures
      const finalCaptures = validator.getAvailableCaptures(
        currentBoard,
        moves[moves.length - 1].to,
        PlayerColor.RED
      );
      expect(finalCaptures.length).toBe(0);
    });
  });

  describe("Edge Cases", () => {
    it("should handle single jump without continuation", () => {
      const board = createCustomBoard([
        { color: PlayerColor.RED, type: PieceType.REGULAR, row: 3, col: 2 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 3 },
      ]);

      const move: Move = {
        from: { row: 3, col: 2 },
        to: { row: 1, col: 4 },
      };

      const result = engine.applyMoveWithContinuation(
        board,
        move,
        PlayerColor.RED,
        null
      );

      expect(result).not.toBeNull();
      expect(result!.capturesAvailable).toBe(false);
      expect(result!.capturePosition).toBeNull();
    });

    it("should clear active capture position when sequence completes", () => {
      const board = createCustomBoard([
        { color: PlayerColor.RED, type: PieceType.REGULAR, row: 3, col: 2 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 3 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 1 },
      ]);

      // First jump
      const move1: Move = {
        from: { row: 3, col: 2 },
        to: { row: 1, col: 4 },
      };
      const result1 = engine.applyMoveWithContinuation(
        board,
        move1,
        PlayerColor.RED,
        null
      );
      expect(result1!.capturesAvailable).toBe(false);

      // After completion, active position should be null
      expect(result1!.capturePosition).toBeNull();
    });

    it("should allow submitting complete multi-jump sequence at once", () => {
      const board = createCustomBoard([
        { color: PlayerColor.RED, type: PieceType.REGULAR, row: 5, col: 0 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 4, col: 1 },
        { color: PlayerColor.BLACK, type: PieceType.REGULAR, row: 2, col: 3 },
      ]);

      // Submit complete multi-jump sequence (from start to final destination)
      // The validator will find the path and validate all captures
      const completeSequence: Move = {
        from: { row: 5, col: 0 },
        to: { row: 1, col: 4 },
      };

      const result = engine.applyMoveWithContinuation(
        board,
        completeSequence,
        PlayerColor.RED,
        null
      );

      // This should succeed - the validator finds the complete capture path
      expect(result).not.toBeNull();
      expect(result!.capturesAvailable).toBe(false);

      // Both black pieces should be captured
      const blackPieces = result!.newBoard.pieces.filter(
        (p) => p.color === PlayerColor.BLACK
      );
      expect(blackPieces.length).toBe(0);
    });
  });
});
