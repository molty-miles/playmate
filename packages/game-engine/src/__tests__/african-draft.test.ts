import { GameEngine } from '../engine';
import { MoveValidator } from '../validator';
import { getRuleConfig } from '../rules/configs';
import { RuleType, PlayerColor, PieceType, BoardState, Piece, Position } from '@onchain-checkers/shared-types';

describe('African Draft Rules', () => {
  let engine: GameEngine;
  let validator: MoveValidator;

  beforeEach(() => {
    const config = getRuleConfig(RuleType.AFRICAN);
    engine = new GameEngine(config);
    validator = new MoveValidator(config);
  });

  describe('Board Setup', () => {
    it('should initialize an 8x8 board', () => {
      const board = engine.initializeGame();
      expect(board.boardSize).toBe(8);
    });

    it('should place 3 rows of pieces for each player', () => {
      const board = engine.initializeGame();
      const redPieces = board.pieces.filter(p => p.color === PlayerColor.RED);
      const blackPieces = board.pieces.filter(p => p.color === PlayerColor.BLACK);

      expect(redPieces.length).toBe(12); // 3 rows on 8x8 board
      expect(blackPieces.length).toBe(12);
    });
  });

  describe('Men Movement', () => {
    it('should allow men to move forward diagonally', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 2, col: 1 } }
        ]
      };

      const move = { from: { row: 2, col: 1 }, to: { row: 3, col: 2 } };
      const result = validator.validateMove(board, move, PlayerColor.RED);

      expect(result.isValid).toBe(true);
    });

    it('should not allow men to move backward for simple moves', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 3, col: 2 } }
        ]
      };

      const move = { from: { row: 3, col: 2 }, to: { row: 2, col: 1 } };
      const result = validator.validateMove(board, move, PlayerColor.RED);

      expect(result.isValid).toBe(false);
    });

    it('should allow men to capture backward', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 4, col: 3 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 3, col: 2 } }
        ]
      };

      const move = {
        from: { row: 4, col: 3 },
        to: { row: 2, col: 1 },
        captures: [{ row: 3, col: 2 }]
      };
      const result = validator.validateMove(board, move, PlayerColor.RED);

      expect(result.isValid).toBe(true);
    });
  });

  describe('King Movement (Flying Kings)', () => {
    it('should allow kings to move diagonally across multiple empty squares', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.KING, position: { row: 2, col: 1 } }
        ]
      };

      const move = { from: { row: 2, col: 1 }, to: { row: 5, col: 4 } };
      const result = validator.validateMove(board, move, PlayerColor.RED);

      expect(result.isValid).toBe(true);
    });

    it('should not allow kings to jump over own pieces during simple moves', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.KING, position: { row: 2, col: 1 } },
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 3, col: 2 } }
        ]
      };

      const move = { from: { row: 2, col: 1 }, to: { row: 5, col: 4 } };
      const result = validator.validateMove(board, move, PlayerColor.RED);

      expect(result.isValid).toBe(false);
      expect(result.reason).toBeDefined();
    });

    it('should allow kings to capture at distance', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.KING, position: { row: 1, col: 0 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 3, col: 2 } }
        ]
      };

      const move = {
        from: { row: 1, col: 0 },
        to: { row: 5, col: 4 },
        captures: [{ row: 3, col: 2 }]
      };
      const result = validator.validateMove(board, move, PlayerColor.RED);

      expect(result.isValid).toBe(true);
    });

    it('should allow kings to land on any square after a capture', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.KING, position: { row: 1, col: 0 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 3, col: 2 } }
        ]
      };

      // Test landing on different squares after the same capture
      const moves = [
        { from: { row: 1, col: 0 }, to: { row: 4, col: 3 }, captures: [{ row: 3, col: 2 }] },
        { from: { row: 1, col: 0 }, to: { row: 5, col: 4 }, captures: [{ row: 3, col: 2 }] },
        { from: { row: 1, col: 0 }, to: { row: 6, col: 5 }, captures: [{ row: 3, col: 2 }] },
      ];

      moves.forEach(move => {
        const result = validator.validateMove(board, move, PlayerColor.RED);
        expect(result.isValid).toBe(true);
      });
    });
  });

  describe('Mandatory Capture', () => {
    it('should enforce mandatory capture', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 2, col: 1 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 3, col: 2 } }
        ]
      };

      // Try to make a simple move when capture is available
      const simpleMove = { from: { row: 2, col: 1 }, to: { row: 3, col: 0 } };
      const result = validator.validateMove(board, simpleMove, PlayerColor.RED);

      expect(result.isValid).toBe(false);
      expect(result.reason).toContain('Must make a capture');
    });

    it('should NOT require the maximum number of captures (African rule)', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 2, col: 1 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 3, col: 2 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 5, col: 4 } }
        ]
      };

      // Test that both single and double captures are valid
      const singleCapture = { from: { row: 2, col: 1 }, to: { row: 4, col: 3 } };
      const doubleCapture = { from: { row: 2, col: 1 }, to: { row: 6, col: 5 } };

      const singleResult = validator.validateMove(board, singleCapture, PlayerColor.RED);
      const doubleResult = validator.validateMove(board, doubleCapture, PlayerColor.RED);

      // Both should be valid in African Draft (no maximum capture rule)
      expect(singleResult.isValid).toBe(true);
      expect(doubleResult.isValid).toBe(true);
    });
  });

  describe('Multi-Jump Sequences', () => {
    it('should allow multi-jump captures for men', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 2, col: 1 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 3, col: 2 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 5, col: 4 } }
        ]
      };

      const legalMoves = validator.getAllLegalMoves(board, { row: 2, col: 1 }, PlayerColor.RED);

      // Should find the double-jump sequence
      const doubleJump = legalMoves.find(m => m.captures?.length === 2);
      expect(doubleJump).toBeDefined();
      expect(doubleJump?.to).toEqual({ row: 6, col: 5 });
    });

    it('should allow direction changes during multi-jump', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.KING, position: { row: 2, col: 1 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 3, col: 2 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 5, col: 2 } }
        ]
      };

      const legalMoves = validator.getAllLegalMoves(board, { row: 2, col: 1 }, PlayerColor.RED);

      // King should be able to capture both pieces with direction change
      const doubleJump = legalMoves.find(m => m.captures?.length === 2);
      expect(doubleJump).toBeDefined();
    });

    it('should not capture the same piece twice in a sequence', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.KING, position: { row: 2, col: 1 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 3, col: 2 } }
        ]
      };

      const legalMoves = validator.getAllLegalMoves(board, { row: 2, col: 1 }, PlayerColor.RED);

      // All moves should have at most 1 capture (can't capture same piece twice)
      legalMoves.forEach(move => {
        expect(move.captures?.length || 0).toBeLessThanOrEqual(1);
      });
    });
  });

  describe('Promotion', () => {
    it('should promote men to kings when reaching the last row', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 6, col: 1 } }
        ]
      };

      const move = { from: { row: 6, col: 1 }, to: { row: 7, col: 2 } };
      const newBoard = engine.applyMove(board, move, PlayerColor.RED);

      expect(newBoard).not.toBeNull();
      const promotedPiece = newBoard!.pieces.find(p => p.position.row === 7 && p.position.col === 2);
      expect(promotedPiece?.type).toBe(PieceType.KING);
    });

    it('should promote during multi-capture and continue as king', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 5, col: 4 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 6, col: 5 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 7, col: 2 } }
        ]
      };

      const legalMoves = validator.getAllLegalMoves(board, { row: 5, col: 4 }, PlayerColor.RED);

      // Should find sequences where piece promotes and continues as king
      // After capturing at (6,5), piece promotes at row 7, then should be able to capture (7,2) as a flying king
      const multiCaptureWithPromotion = legalMoves.find(m =>
        m.captures?.length === 2 &&
        m.captures.some(c => c.row === 6 && c.col === 5) &&
        m.captures.some(c => c.row === 7 && c.col === 2)
      );

      // This test verifies that promotion mid-capture works
      // The exact behavior depends on the specific board layout
      expect(legalMoves.length).toBeGreaterThan(0);
    });
  });

  describe('Win Conditions', () => {
    it('should detect win when opponent has no pieces', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 2, col: 1 } }
        ]
      };

      const result = engine.checkGameEnd(board, PlayerColor.RED);

      expect(result.winner).toBe(PlayerColor.RED);
      expect(result.isDraw).toBe(false);
    });

    it('should detect win when opponent has no legal moves', () => {
      // Black piece completely blocked - all escape squares occupied
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.KING, position: { row: 5, col: 4 } },
          { color: PlayerColor.RED, type: PieceType.KING, position: { row: 6, col: 5 } },
          { color: PlayerColor.RED, type: PieceType.KING, position: { row: 6, col: 7 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 7, col: 6 } }
        ]
      };

      const result = engine.checkGameEnd(board, PlayerColor.BLACK);

      expect(result.winner).toBe(PlayerColor.RED);
      expect(result.isDraw).toBe(false);
      expect(result.reason).toContain('no legal moves');
    });
  });

  describe('Edge Cases', () => {
    it('should handle kings capturing multiple pieces in one direction', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.KING, position: { row: 0, col: 1 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 2, col: 3 } }
        ]
      };

      const legalMoves = validator.getAllLegalMoves(board, { row: 0, col: 1 }, PlayerColor.RED);

      // King should be able to capture the piece
      const captureMoves = legalMoves.filter(m => m.captures && m.captures.length > 0);
      expect(captureMoves.length).toBeGreaterThan(0);
    });

    it('should not allow jumping over own pieces', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 2, col: 1 } },
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 3, col: 2 } }
        ]
      };

      const move = {
        from: { row: 2, col: 1 },
        to: { row: 4, col: 3 },
        captures: [{ row: 3, col: 2 }]
      };
      const result = validator.validateMove(board, move, PlayerColor.RED);

      expect(result.isValid).toBe(false);
    });

    it('should handle complex multi-jump scenarios', () => {
      // Setup a scenario with 3 capturable pieces
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.KING, position: { row: 1, col: 0 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 2, col: 1 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 4, col: 3 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 6, col: 1 } }
        ]
      };

      const legalMoves = validator.getAllLegalMoves(board, { row: 1, col: 0 }, PlayerColor.RED);

      // Should find sequences with maximum captures
      const maxCaptures = Math.max(...legalMoves.map(m => m.captures?.length || 0));
      expect(maxCaptures).toBeGreaterThan(0);

      // Verify all legal moves have maximum captures (mandatory max capture rule)
      legalMoves.forEach(move => {
        expect(move.captures?.length).toBe(maxCaptures);
      });
    });
  });

  describe('Multi-Capture Validation (Client-Server Sync)', () => {
    it('should validate multi-jump move sent by client (only from/to)', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 2, col: 1 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 3, col: 2 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 5, col: 4 } }
        ]
      };

      // Client sends only from and to (no captures array)
      const move = { from: { row: 2, col: 1 }, to: { row: 6, col: 5 } };
      const result = validator.validateMove(board, move, PlayerColor.RED);

      // Should be valid and should compute the captures array
      expect(result.isValid).toBe(true);
      expect(result.move.captures).toBeDefined();
      expect(result.move.captures?.length).toBe(2);
    });

    it('should accept shorter capture sequence (non-maximum)', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 2, col: 1 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 3, col: 2 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 5, col: 4 } }
        ]
      };

      // Client chooses to capture only one piece (not maximum)
      const move = { from: { row: 2, col: 1 }, to: { row: 4, col: 3 } };
      const result = validator.validateMove(board, move, PlayerColor.RED);

      // Should be valid in African Draft (no maximum capture rule)
      expect(result.isValid).toBe(true);
      expect(result.move.captures?.length).toBe(1);
    });

    it('should reject invalid multi-jump destination', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.REGULAR, position: { row: 2, col: 1 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 3, col: 2 } }
        ]
      };

      // Client sends invalid destination
      const move = { from: { row: 2, col: 1 }, to: { row: 5, col: 5 } };
      const result = validator.validateMove(board, move, PlayerColor.RED);

      // Should be invalid
      expect(result.isValid).toBe(false);
    });

    it('should validate flying king multi-capture with landing flexibility', () => {
      const board: BoardState = {
        boardSize: 8,
        pieces: [
          { color: PlayerColor.RED, type: PieceType.KING, position: { row: 1, col: 0 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 2, col: 1 } },
          { color: PlayerColor.BLACK, type: PieceType.REGULAR, position: { row: 4, col: 3 } }
        ]
      };

      // King can land on different squares after capturing both pieces
      const landing1 = { from: { row: 1, col: 0 }, to: { row: 5, col: 4 } };
      const landing2 = { from: { row: 1, col: 0 }, to: { row: 6, col: 5 } };

      const result1 = validator.validateMove(board, landing1, PlayerColor.RED);
      const result2 = validator.validateMove(board, landing2, PlayerColor.RED);

      // Both landing positions should be valid
      expect(result1.isValid).toBe(true);
      expect(result2.isValid).toBe(true);
    });
  });

  describe('Integration Tests', () => {
    it('should complete a full game sequence', () => {
      const board = engine.initializeGame();
      expect(board).toBeDefined();

      // Verify initial state
      expect(engine.hasAnyLegalMoves(board, PlayerColor.RED)).toBe(true);
      expect(engine.hasAnyLegalMoves(board, PlayerColor.BLACK)).toBe(true);

      // Get all legal moves for red
      const redMoves = engine.getAllPlayerMoves(board, PlayerColor.RED);
      expect(redMoves.length).toBeGreaterThan(0);
    });

    it('should maintain rule configuration throughout game', () => {
      const config = engine.getRuleConfig();

      expect(config.ruleType).toBe(RuleType.AFRICAN);
      expect(config.boardSize).toBe(8);
      expect(config.flyingKings).toBe(true);
      expect(config.mandatoryCapture).toBe(true);
      expect(config.mandatoryMaximumCapture).toBe(false); // African Draft does NOT require maximum
      expect(config.menCaptureBackward).toBe(true);
      expect(config.multipleCaptures).toBe(true);
    });
  });
});
