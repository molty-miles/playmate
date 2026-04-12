"use client";

import { useCallback, useMemo } from "react";
import {
  ChessBoardState,
  ChessMove,
  ChessPieceType,
  PlayerColor,
  Position,
} from "@playmate/shared-types";

export function useChessEngine() {
  const isValidPosition = (pos: Position) => pos.row >= 0 && pos.row < 8 && pos.col >= 0 && pos.col < 8;

  const isValidChessMove = (
    board: ChessBoardState,
    from: Position,
    to: Position,
    playerColor: PlayerColor
  ): ChessMove | null => {
    const piece = board.pieces.find(
      (p) => p.position.row === from.row && p.position.col === from.col
    );

    if (!piece || piece.color !== playerColor) return null;

    const colDiff = Math.abs(to.col - from.col);

    const destPiece = board.pieces.find(
      (p) => p.position.row === to.row && p.position.col === to.col
    );
    if (destPiece && destPiece.color === playerColor) return null;

    const isCapture = destPiece && destPiece.color !== playerColor;

    const move: ChessMove = {
      from,
      to,
      piece: piece.type,
      captures: isCapture ? [to] : undefined,
    };

    if (piece.type === ChessPieceType.PAWN) {
      const promotionRow = playerColor === PlayerColor.RED ? 0 : 7;
      if (to.row === promotionRow) {
        move.promotion = ChessPieceType.QUEEN;
      }
    }

    if (piece.type === ChessPieceType.KING && colDiff === 2) {
      move.isCastling = to.col > from.col ? "kingside" : "queenside";
    }

    if (
      piece.type === ChessPieceType.PAWN &&
      board.enPassantTarget &&
      to.row === board.enPassantTarget.row &&
      to.col === board.enPassantTarget.col
    ) {
      move.isEnPassant = true;
      move.captures = [{ row: from.row, col: to.col }];
    }

    return move;
  };

  const getPossibleMoves = (
    board: ChessBoardState,
    position: Position,
    playerColor: PlayerColor
  ): Position[] => {
    const piece = board.pieces.find(
      (p) => p.position.row === position.row && p.position.col === position.col
    );

    if (!piece || piece.color !== playerColor) return [];

    const moves: Position[] = [];
    const { row, col } = position;

    switch (piece.type) {
      case ChessPieceType.PAWN: {
        const direction = playerColor === PlayerColor.RED ? -1 : 1;
        const startRow = playerColor === PlayerColor.RED ? 6 : 1;

        const forward = { row: row + direction, col };
        if (isValidPosition(forward) && !board.pieces.find((p) => p.position.row === forward.row && p.position.col === forward.col)) {
          moves.push(forward);
          if (row === startRow) {
            const doubleForward = { row: row + 2 * direction, col };
            if (!board.pieces.find((p) => p.position.row === doubleForward.row && p.position.col === doubleForward.col)) {
              moves.push(doubleForward);
            }
          }
        }

        for (const dc of [-1, 1]) {
          const capture = { row: row + direction, col: col + dc };
          if (isValidPosition(capture)) {
            const target = board.pieces.find(p => p.position.row === capture.row && p.position.col === capture.col);
            if (target && target.color !== playerColor) moves.push(capture);
            if (board.enPassantTarget?.row === capture.row && board.enPassantTarget?.col === capture.col) moves.push(capture);
          }
        }
        break;
      }

      case ChessPieceType.KNIGHT: {
        const knightMoves = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        for (const [dr, dc] of knightMoves) {
          const newPos = { row: row + dr, col: col + dc };
          if (isValidPosition(newPos)) {
            const target = board.pieces.find(p => p.position.row === newPos.row && p.position.col === newPos.col);
            if (!target || target.color !== playerColor) moves.push(newPos);
          }
        }
        break;
      }

      case ChessPieceType.BISHOP:
      case ChessPieceType.ROOK:
      case ChessPieceType.QUEEN: {
        const directions = piece.type === ChessPieceType.BISHOP ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] :
                          piece.type === ChessPieceType.ROOK ? [[-1, 0], [1, 0], [0, -1], [0, 1]] :
                          [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
        for (const [dr, dc] of directions) {
          for (let i = 1; i < 8; i++) {
            const newPos = { row: row + dr * i, col: col + dc * i };
            if (!isValidPosition(newPos)) break;
            const target = board.pieces.find(p => p.position.row === newPos.row && p.position.col === newPos.col);
            if (target) {
              if (target.color !== playerColor) moves.push(newPos);
              break;
            }
            moves.push(newPos);
          }
        }
        break;
      }

      case ChessPieceType.KING: {
        const directions = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
        for (const [dr, dc] of directions) {
          const newPos = { row: row + dr, col: col + dc };
          if (isValidPosition(newPos)) {
            const target = board.pieces.find(p => p.position.row === newPos.row && p.position.col === newPos.col);
            if (!target || target.color !== playerColor) moves.push(newPos);
          }
        }
        if (!piece.hasMoved) {
          const kingRow = playerColor === PlayerColor.RED ? 7 : 0;
          if (row === kingRow && col === 4) {
            const rights = playerColor === PlayerColor.RED ? board.castlingRights.whiteKingSide : board.castlingRights.blackKingSide;
            if (rights && !board.pieces.find(p => p.position.row === kingRow && [5, 6].includes(p.position.col))) moves.push({ row: kingRow, col: 6 });
            const qRights = playerColor === PlayerColor.RED ? board.castlingRights.whiteQueenSide : board.castlingRights.blackQueenSide;
            if (qRights && !board.pieces.find(p => p.position.row === kingRow && [1, 2, 3].includes(p.position.col))) moves.push({ row: kingRow, col: 2 });
          }
        }
        break;
      }
    }
    return moves;
  };

  // Apply a chess move client-side for instant optimistic UI feedback.
  // Handles: regular moves, captures, castling (rook swap), en passant, promotion.
  // The server's authoritative board_state_after will overwrite this ~150ms later.
  const applyChessMove = useCallback((
    board: ChessBoardState,
    move: ChessMove,
    playerColor: PlayerColor
  ): ChessBoardState => {
    const pieces = board.pieces
      .filter(p => {
        // Remove captured pieces (regular capture or en passant)
        if (move.captures?.some(c => c.row === p.position.row && c.col === p.position.col)) return false;
        return true;
      })
      .map(p => {
        // Move the main piece, handle promotion
        if (p.position.row === move.from.row && p.position.col === move.from.col) {
          return { ...p, position: { ...move.to }, type: move.promotion ?? p.type, hasMoved: true };
        }
        // Castling: also move the rook to its new square
        if (move.isCastling) {
          const kingRow = playerColor === PlayerColor.RED ? 7 : 0;
          if (move.isCastling === "kingside" && p.position.row === kingRow && p.position.col === 7) {
            return { ...p, position: { row: kingRow, col: 5 }, hasMoved: true };
          }
          if (move.isCastling === "queenside" && p.position.row === kingRow && p.position.col === 0) {
            return { ...p, position: { row: kingRow, col: 3 }, hasMoved: true };
          }
        }
        return p;
      });

    return { ...board, pieces, enPassantTarget: undefined };
  }, []);

  return { isValidChessMove, getPossibleMoves, applyChessMove };
}
