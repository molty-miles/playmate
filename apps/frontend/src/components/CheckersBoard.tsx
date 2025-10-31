"use client";

import { useEffect, useState } from "react";
import { getPieceAt } from "@onchain-checkers/game-engine";
import {
  BoardState,
  Move,
  PieceType,
  PlayerColor,
  Position,
} from "@onchain-checkers/shared-types";
import { useHapticFeedback, useSoundEffects } from "@/lib/useSoundEffects";

interface CheckersBoardProps {
  boardState: BoardState;
  currentTurn: PlayerColor | null;
  playerColor: PlayerColor;
  pendingMove: Move | null;
  onMoveSelected: (move: Move | null) => void;
  disabled?: boolean;
}

export function CheckersBoard({
  boardState,
  currentTurn,
  playerColor,
  pendingMove,
  onMoveSelected,
  disabled = false,
}: CheckersBoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<Position | null>(null);
  const [validMoves, setValidMoves] = useState<Position[]>([]);

  const { playClickSound, playMoveSound, playCaptureSound, playKingSound } = useSoundEffects();
  const { vibrateLight, vibrateMedium, vibrateHeavy } = useHapticFeedback();

  useEffect(() => {
    if (pendingMove) {
      setSelectedSquare(pendingMove.from);
      setValidMoves([pendingMove.to]);
    } else {
      setValidMoves([]);
    }
  }, [pendingMove]);

  const samePosition = (a: Position | null, b: Position | null) => {
    if (!a || !b) return false;
    return a.row === b.row && a.col === b.col;
  };

  const handleSquareClick = (position: Position) => {
    if (disabled || currentTurn !== playerColor) return;

    const piece = getPieceAt(boardState, position);
    const isSameSquare = samePosition(selectedSquare, position);

    if (piece && piece.color === playerColor) {
      playClickSound();
      vibrateLight();

      if (isSameSquare) {
        setSelectedSquare(null);
        setValidMoves([]);
        onMoveSelected(null);
        return;
      }

      setSelectedSquare(position);
      setValidMoves([]);
      onMoveSelected(null);
      return;
    }

    if (selectedSquare) {
      const move: Move = {
        from: selectedSquare,
        to: position,
      };

      const isCapture = Math.abs(position.row - selectedSquare.row) === 2;
      const selectedPiece = getPieceAt(boardState, selectedSquare);

      const willBecomeKing =
        selectedPiece &&
        selectedPiece.type !== PieceType.KING &&
        ((selectedPiece.color === PlayerColor.RED && position.row === 0) ||
          (selectedPiece.color === PlayerColor.BLACK && position.row === boardState.boardSize - 1));

      if (willBecomeKing) {
        playKingSound();
        vibrateHeavy();
      } else if (isCapture) {
        playCaptureSound();
        vibrateMedium();
      } else {
        playMoveSound();
        vibrateLight();
      }

      setValidMoves([position]);
      onMoveSelected(move);
      return;
    }

    onMoveSelected(null);
  };

  const isValidMoveSquare = (position: Position): boolean => {
    if (pendingMove && pendingMove.to.row === position.row && pendingMove.to.col === position.col) {
      return true;
    }

    return validMoves.some((move) => move.row === position.row && move.col === position.col);
  };

  const isSelectedSquare = (position: Position): boolean => {
    if (pendingMove && pendingMove.from.row === position.row && pendingMove.from.col === position.col) {
      return true;
    }

    return selectedSquare !== null && selectedSquare.row === position.row && selectedSquare.col === position.col;
  };

  return (
    <div
      className="checkers-board"
      style={{
        gridTemplateColumns: `repeat(${boardState.boardSize}, 1fr)`,
        gridTemplateRows: `repeat(${boardState.boardSize}, 1fr)`,
      }}
    >
      {Array.from({ length: boardState.boardSize }).map((_, row) =>
        Array.from({ length: boardState.boardSize }).map((_, col) => {
          const position: Position = { row, col };
          const piece = getPieceAt(boardState, position);
          const isDark = (row + col) % 2 === 1;
          const selected = isSelectedSquare(position);
          const valid = isValidMoveSquare(position);

          return (
            <div
              key={`${row}-${col}`}
              className={`checkers-square ${isDark ? "dark" : "light"} ${
                selected ? "selected" : ""
              } ${valid ? "valid-move" : ""}`}
              onClick={() => handleSquareClick(position)}
            >
              {piece && (
                <div
                  className={`checkers-piece ${piece.color} ${
                    piece.type === PieceType.KING ? "king" : ""
                  } ${
                    pendingMove &&
                    pendingMove.from.row === row &&
                    pendingMove.from.col === col
                      ? "pending"
                      : ""
                  }`}
                />
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
