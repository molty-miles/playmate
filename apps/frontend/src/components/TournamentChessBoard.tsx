"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
    ChessBoardState,
    ChessMove,
    ChessPieceType,
    PlayerColor,
    Position,
} from "@playmate/shared-types";
import { useExistingSocket } from "@/lib/useSocket";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Trophy, ArrowLeft } from "lucide-react";
import { ChessBoard } from "./ChessBoard";
import { TournamentMoveTimer } from "./TournamentMoveTimer";
import { toast } from "sonner";

interface TournamentChessBoardProps {
    matchId: string;
    onBack: () => void;
    onGameEnd?: (winner: PlayerColor) => void;
}

// Initial chess board state
const getInitialBoardState = (): ChessBoardState => ({
    pieces: [
        // White pieces (bottom)
        { color: PlayerColor.RED, type: ChessPieceType.ROOK, position: { row: 7, col: 0 }, hasMoved: false },
        { color: PlayerColor.RED, type: ChessPieceType.KNIGHT, position: { row: 7, col: 1 }, hasMoved: false },
        { color: PlayerColor.RED, type: ChessPieceType.BISHOP, position: { row: 7, col: 2 }, hasMoved: false },
        { color: PlayerColor.RED, type: ChessPieceType.QUEEN, position: { row: 7, col: 3 }, hasMoved: false },
        { color: PlayerColor.RED, type: ChessPieceType.KING, position: { row: 7, col: 4 }, hasMoved: false },
        { color: PlayerColor.RED, type: ChessPieceType.BISHOP, position: { row: 7, col: 5 }, hasMoved: false },
        { color: PlayerColor.RED, type: ChessPieceType.KNIGHT, position: { row: 7, col: 6 }, hasMoved: false },
        { color: PlayerColor.RED, type: ChessPieceType.ROOK, position: { row: 7, col: 7 }, hasMoved: false },
        ...Array.from({ length: 8 }, (_, i) => ({
            color: PlayerColor.RED,
            type: ChessPieceType.PAWN,
            position: { row: 6, col: i },
            hasMoved: false,
        })),
        // Black pieces (top)
        { color: PlayerColor.BLACK, type: ChessPieceType.ROOK, position: { row: 0, col: 0 }, hasMoved: false },
        { color: PlayerColor.BLACK, type: ChessPieceType.KNIGHT, position: { row: 0, col: 1 }, hasMoved: false },
        { color: PlayerColor.BLACK, type: ChessPieceType.BISHOP, position: { row: 0, col: 2 }, hasMoved: false },
        { color: PlayerColor.BLACK, type: ChessPieceType.QUEEN, position: { row: 0, col: 3 }, hasMoved: false },
        { color: PlayerColor.BLACK, type: ChessPieceType.KING, position: { row: 0, col: 4 }, hasMoved: false },
        { color: PlayerColor.BLACK, type: ChessPieceType.BISHOP, position: { row: 0, col: 5 }, hasMoved: false },
        { color: PlayerColor.BLACK, type: ChessPieceType.KNIGHT, position: { row: 0, col: 6 }, hasMoved: false },
        { color: PlayerColor.BLACK, type: ChessPieceType.ROOK, position: { row: 0, col: 7 }, hasMoved: false },
        ...Array.from({ length: 8 }, (_, i) => ({
            color: PlayerColor.BLACK,
            type: ChessPieceType.PAWN,
            position: { row: 1, col: i },
            hasMoved: false,
        })),
    ],
    boardSize: 8,
    enPassantTarget: null,
    castlingRights: {
        whiteKingSide: true,
        whiteQueenSide: true,
        blackKingSide: true,
        blackQueenSide: true,
    },
    halfMoveClock: 0,
    fullMoveNumber: 1,
    positionHistory: [],
});

export function TournamentChessBoard({ matchId, onBack, onGameEnd }: TournamentChessBoardProps) {
    const { socket, isConnected } = useExistingSocket();
    // const { toast } = useToast();

    // Game state
    const [boardState, setBoardState] = useState<ChessBoardState>(getInitialBoardState());
    const [currentTurn, setCurrentTurn] = useState<PlayerColor>(PlayerColor.RED);
    const [playerColor, setPlayerColor] = useState<PlayerColor>(PlayerColor.RED);
    const [isSpectator, setIsSpectator] = useState(false);
    const [isGameOver, setIsGameOver] = useState(false);
    const [winner, setWinner] = useState<PlayerColor | null>(null);
    const [lastMove, setLastMove] = useState<{ from: Position; to: Position } | null>(null);
    const [joinedRoom, setJoinedRoom] = useState(false);
    
    // Pre-move state for rollback on invalid move
    const preMoveStateRef = useRef<{ boardState: ChessBoardState; currentTurn: PlayerColor } | null>(null);

    // Join tournament match room
    useEffect(() => {
        if (!socket || !isConnected) return;

        socket.emit("join_tournament_match", { matchId });
        setJoinedRoom(true);

        // Cleanup
        return () => {
            socket.emit("leave_tournament_match", { matchId });
        };
    }, [socket, isConnected, matchId]);

    // Socket Event Listeners
    useEffect(() => {
        if (!socket) return;

        // Move made by opponent (or self, confirmed by server)
        socket.on("tournament_move_made", (data: {
            matchId: string;
            move: ChessMove;
            playerColor: PlayerColor;
            gameState: any
        }) => {
            if (data.matchId !== matchId) return;

            // Update board state
            if (data.gameState && data.gameState.boardState) {
                setBoardState(data.gameState.boardState);
                setCurrentTurn(data.gameState.currentTurn);

                // Update last move highlight
                setLastMove({
                    from: data.move.from,
                    to: data.move.to
                });
            }
        });

        // Invalid move error
        socket.on("tournament_invalid_move", (data: { matchId: string; reason: string }) => {
            if (data.matchId !== matchId) return;

            toast.error(data.reason || "Invalid Move");
            // Rollback to pre-move state if we were in an optimistic update
            if (preMoveStateRef.current) {
                setBoardState(preMoveStateRef.current.boardState);
                setCurrentTurn(preMoveStateRef.current.currentTurn);
                preMoveStateRef.current = null;
            }
            // Resync with server to ensure state consistency
            if (isConnected) {
                socket.emit("join_tournament_match", { matchId });
            }
        });

        // Match completed
        socket.on("tournament_match_completed", (data: { matchId: string; winner: PlayerColor }) => {
            if (data.matchId !== matchId) return;

            setIsGameOver(true);
            setWinner(data.winner);
            if (onGameEnd) onGameEnd(data.winner);

            toast.success(`Game Over. Winner: ${data.winner === PlayerColor.RED ? "White" : "Black"}`);
        });

        // Timeout
        socket.on("tournament_match_timeout", (data: { matchId: string; timedOutPlayer: PlayerColor; winner: PlayerColor }) => {
            if (data.matchId !== matchId) return;

            setIsGameOver(true);
            setWinner(data.winner);
            if (onGameEnd) onGameEnd(data.winner);

            toast.error(`Timeout! ${data.timedOutPlayer === PlayerColor.RED ? "White" : "Black"} ran out of time. Winner: ${data.winner === PlayerColor.RED ? "White" : "Black"}`);
        });

        return () => {
            socket.off("tournament_move_made");
            socket.off("tournament_invalid_move");
            socket.off("tournament_match_completed");
            socket.off("tournament_match_timeout");
        };
    }, [socket, matchId, onGameEnd]);

    // Handle move selection
    const handleMoveSelected = useCallback((move: ChessMove | null) => {
        if (!move || isSpectator || isGameOver) return;
        if (currentTurn !== playerColor) return;

        // Store pre-move state for rollback on invalid move
        preMoveStateRef.current = { boardState, currentTurn };

        // Emit move to server
        socket?.emit("tournament_make_move", {
            matchId,
            move,
        });
    }, [socket, matchId, currentTurn, playerColor, isSpectator, isGameOver, boardState, currentTurn]);

    return (
        <div className="space-y-4">
            {/* Back Button */}
            <Button variant="ghost" size="sm" onClick={onBack} className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                Back to Tournament
            </Button>

            {/* Match Header */}
            <Card className="glass p-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="text-lg font-semibold">
                            Tournament Match
                        </div>
                        {isSpectator && (
                            <Badge variant="secondary" className="bg-slate-500/20 text-slate-400">
                                Spectating
                            </Badge>
                        )}
                    </div>

                    {/* Timer for current turn */}
                    <div className="flex items-center gap-2">
                        <span className="text-slate-400 text-sm uppercase tracking-wider">Time Remaining:</span>
                        <div className="text-2xl font-mono font-bold tabular-nums text-white">
                            <TournamentMoveTimer matchId={matchId} currentTurn={currentTurn === PlayerColor.RED ? "red" : "black"} />
                        </div>
                    </div>
                </div>
            </Card>

            {/* Chess Board */}
            <div className="relative">
                <ChessBoard
                    boardState={boardState}
                    currentTurn={currentTurn}
                    playerColor={playerColor}
                    pendingMove={null}
                    lastMove={lastMove}
                    onMoveSelected={handleMoveSelected}
                    disabled={isSpectator || isGameOver || currentTurn !== playerColor}
                    isCheck={false} // TODO: Add check detection from boardState
                />

                {/* Spectator Overlay */}
                {isSpectator && (
                    <div className="absolute top-2 right-2">
                        <Badge variant="secondary" className="bg-black/50 text-white border-white/20 backdrop-blur-md">
                            Spectator Mode
                        </Badge>
                    </div>
                )}
            </div>

            {/* Game Over Banner */}
            {isGameOver && (
                <Card className="bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border-yellow-500/50 p-6 text-center">
                    <Trophy className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
                    <h2 className="text-2xl font-bold text-white mb-2">
                        {winner === PlayerColor.RED ? "White Wins!" : "Black Wins!"}
                    </h2>
                    <p className="text-slate-300">
                        The match has ended. Results have been recorded.
                    </p>
                </Card>
            )}
        </div>
    );
}
