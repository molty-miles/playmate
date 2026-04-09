"use client";

import { memo, useEffect, useMemo, useState, useCallback } from "react";
import {
  ChessBoardState,
  ChessMove,
  ChessPieceType,
  PlayerColor,
  Position,
  Move,
} from "@playmate/shared-types";
import { useHapticFeedback, useSoundEffects } from "@/lib/useSoundEffects";
import { useChessEngine } from "@/hooks/useChessEngine";

interface ChessBoardProps {
  boardState: ChessBoardState;
  currentTurn: PlayerColor | null;
  playerColor: PlayerColor;
  pendingMove: Move | null;
  lastMove: Move | null;
  onMoveSelected: (move: ChessMove | null) => void;
  disabled?: boolean;
  isCheck?: boolean;
}

const PIECE_SYMBOLS: Record<ChessPieceType, string> = {
  [ChessPieceType.KING]: "♔",
  [ChessPieceType.QUEEN]: "♕",
  [ChessPieceType.ROOK]: "♖",
  [ChessPieceType.BISHOP]: "♗",
  [ChessPieceType.KNIGHT]: "♘",
  [ChessPieceType.PAWN]: "♙",
};

export const ChessBoard = memo(function ChessBoard({
  boardState,
  currentTurn,
  playerColor,
  pendingMove,
  lastMove,
  onMoveSelected,
  disabled = false,
  isCheck = false,
}: ChessBoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<Position | null>(null);
  const [validMoves, setValidMoves] = useState<Position[]>([]);
  const [showPromotion, setShowPromotion] = useState<Position | null>(null);
  const [promotionMove, setPromotionMove] = useState<ChessMove | null>(null);

  const { playClickSound, playMoveSound, playCaptureSound, playKingSound } = useSoundEffects();
  const { vibrateLight, vibrateMedium, vibrateHeavy, vibrateError } = useHapticFeedback();
  const { isValidChessMove, getPossibleMoves } = useChessEngine();

  // O(1) piece lookup: build position index once per boardState change
  const pieceIndex = useMemo(() => {
    const map = new Map<string, (typeof boardState.pieces)[0]>();
    boardState.pieces.forEach(p => map.set(`${p.position.row},${p.position.col}`, p));
    return map;
  }, [boardState.pieces]);

  useEffect(() => {
    if (pendingMove) {
      setSelectedSquare(pendingMove.from);
      setValidMoves([pendingMove.to]);
    } else {
      setValidMoves([]);
    }
  }, [pendingMove]);

  const samePosition = (a: Position | null, b: Position | null) => a?.row === b?.row && a?.col === b?.col;

  const handlePromotion = useCallback((pieceType: ChessPieceType) => {
    if (!promotionMove) return;
    const move: ChessMove = { ...promotionMove, promotion: pieceType };
    playKingSound();
    vibrateHeavy();
    onMoveSelected(move);
    setShowPromotion(null);
    setPromotionMove(null);
    setSelectedSquare(null);
    setValidMoves([]);
  }, [promotionMove, onMoveSelected, playKingSound, vibrateHeavy]);

  const handleSquareClick = useCallback((position: Position) => {
    if (disabled || currentTurn !== playerColor) {
      vibrateError();
      return;
    }

    const piece = pieceIndex.get(`${position.row},${position.col}`);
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
      setValidMoves(getPossibleMoves(boardState, position, playerColor));
      onMoveSelected(null);
      return;
    }

    if (piece && piece.color !== playerColor && !selectedSquare) {
      vibrateError();
      return;
    }

    if (selectedSquare) {
      if (!validMoves.some(m => m.row === position.row && m.col === position.col)) {
        vibrateError();
        return;
      }

      const move = isValidChessMove(boardState, selectedSquare, position, playerColor);
      if (!move) {
        vibrateError();
        return;
      }

      const selectedPiece = pieceIndex.get(`${selectedSquare.row},${selectedSquare.col}`);
      if (selectedPiece?.type === ChessPieceType.PAWN && position.row === (playerColor === PlayerColor.RED ? 0 : 7)) {
        setShowPromotion(position);
        setPromotionMove(move);
        return;
      }

      if (move.isCastling) { playKingSound(); vibrateHeavy(); }
      else if (move.captures?.length) { playCaptureSound(); vibrateMedium(); }
      else { playMoveSound(); vibrateMedium(); }

      setValidMoves([position]);
      onMoveSelected(move);
      setSelectedSquare(null);
      return;
    }
    vibrateError();
  }, [disabled, currentTurn, playerColor, boardState, pieceIndex, selectedSquare, validMoves, onMoveSelected, playClickSound, vibrateLight, vibrateError, playKingSound, vibrateHeavy, playCaptureSound, vibrateMedium, playMoveSound, isValidChessMove, getPossibleMoves]);

  const kingPosition = useMemo(() => {
    if (!isCheck) return null;
    for (const p of pieceIndex.values()) {
      if (p.type === ChessPieceType.KING && p.color === currentTurn) return p.position;
    }
    return null;
  }, [pieceIndex, currentTurn, isCheck]);

  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];
  const displayFiles = playerColor === PlayerColor.BLACK ? [...files].reverse() : files;
  const displayRanks = playerColor === PlayerColor.BLACK ? [...ranks].reverse() : ranks;

  return (
    <>
      <div className="chess-board-container">
        <div className="chess-coordinates-row top">
          <div className="chess-coordinate-corner"></div>
          {displayFiles.map(file => <div key={`top-${file}`} className="chess-coordinate-file">{file}</div>)}
          <div className="chess-coordinate-corner"></div>
        </div>

        <div className="chess-board-with-ranks">
          <div className="chess-coordinates-col">
            {displayRanks.map(rank => <div key={`left-${rank}`} className="chess-coordinate-rank">{rank}</div>)}
          </div>

          <div className="chess-board">
            {Array.from({ length: 8 }).map((_, dRow) => Array.from({ length: 8 }).map((_, dCol) => {
              const row = playerColor === PlayerColor.BLACK ? dRow : 7 - dRow;
              const col = playerColor === PlayerColor.BLACK ? 7 - dCol : dCol;
              const pos = { row, col };
              const piece = pieceIndex.get(`${row},${col}`);
              const isDark = (row + col) % 2 === 1;
              const selected = (pendingMove?.from.row === row && pendingMove?.from.col === col) || (selectedSquare?.row === row && selectedSquare?.col === col);
              const valid = (pendingMove?.to.row === row && pendingMove?.to.col === col) || validMoves.some(m => m.row === row && m.col === col);
              const lastFrom = lastMove?.from.row === row && lastMove?.from.col === col;
              const lastTo = lastMove?.to.row === row && lastMove?.to.col === col;
              const inCheck = kingPosition?.row === row && kingPosition?.col === col;

              return (
                <div key={`${row}-${col}`} className={`chess-square ${isDark ? "dark" : "light"} ${selected ? "selected" : ""} ${valid ? "valid-move" : ""} ${lastFrom ? "last-move-from" : ""} ${lastTo ? "last-move-to" : ""} ${inCheck ? "in-check" : ""}`} onClick={() => handleSquareClick(pos)}>
                  {piece && <div className={`chess-piece ${piece.color} ${pendingMove?.from.row === row && pendingMove?.from.col === col ? "pending" : ""}`}>{PIECE_SYMBOLS[piece.type]}</div>}
                </div>
              );
            }))}
          </div>

          <div className="chess-coordinates-col">
            {displayRanks.map(rank => <div key={`right-${rank}`} className="chess-coordinate-rank">{rank}</div>)}
          </div>
        </div>

        <div className="chess-coordinates-row bottom">
          <div className="chess-coordinate-corner"></div>
          {displayFiles.map(file => <div key={`bottom-${file}`} className="chess-coordinate-file">{file}</div>)}
          <div className="chess-coordinate-corner"></div>
        </div>
      </div>

      {showPromotion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-[color:var(--card)] rounded-2xl p-6 shadow-2xl border border-[color:var(--card-border)]">
            <h3 className="text-lg font-bold text-[color:var(--text-primary)] mb-4 text-center">Promote Pawn</h3>
            <div className="flex gap-3">
              {[ChessPieceType.QUEEN, ChessPieceType.ROOK, ChessPieceType.BISHOP, ChessPieceType.KNIGHT].map(type => (
                <button key={type} onClick={() => handlePromotion(type)} className="w-14 h-14 flex items-center justify-center text-3xl bg-[color:var(--surface-elevated)] hover:bg-[color:var(--surface-elevated-hover)] rounded-xl transition-colors border border-[color:var(--card-border)]">
                  {PIECE_SYMBOLS[type]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
});