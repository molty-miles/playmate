"use client";

import { useState, useEffect } from "react";
import { CheckersBoard } from "./CheckersBoard";
import { BoardState, Move, PlayerColor, GameStatus } from "@skillpot/shared-types";
import { initializeBoard, getRuleConfig, RuleType } from "@skillpot/game-engine";

interface GameRoomProps {
  gameId: string;
  onBack: () => void;
}

export function GameRoom({ gameId, onBack }: GameRoomProps) {
  const [boardState, setBoardState] = useState<BoardState>(() =>
    initializeBoard(getRuleConfig(RuleType.AMERICAN))
  );
  const [currentTurn, setCurrentTurn] = useState<PlayerColor>(PlayerColor.RED);
  const [playerColor] = useState<PlayerColor>(PlayerColor.RED); // TODO: Get from backend
  const [gameStatus, setGameStatus] = useState<GameStatus>(GameStatus.PLAYING);
  const [winner, setWinner] = useState<string | null>(null);

  const handleMove = (move: Move) => {
    // TODO: Send move via Socket.IO
    console.log("Move:", move);
  };

  const isMyTurn = currentTurn === playerColor;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
        {/* Game Info Header */}
        <div className="bg-gradient-to-r from-primary-600 to-primary-700 p-6 text-white">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold">Game in Progress</h2>
              <p className="text-primary-100">Game ID: {gameId.slice(0, 8)}...</p>
            </div>
            <button
              onClick={onBack}
              className="bg-white text-primary-600 px-4 py-2 rounded-lg font-medium hover:bg-primary-50 transition-colors"
            >
              Leave Game
            </button>
          </div>
        </div>

        {/* Game Board */}
        <div className="p-6">
          <div className="grid md:grid-cols-3 gap-6">
            {/* Left Panel - Opponent Info */}
            <div className="space-y-4">
              <div className="bg-gray-100 rounded-lg p-4">
                <h3 className="font-semibold text-gray-700 mb-2">Opponent</h3>
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-black rounded-full"></div>
                  <span className="text-sm text-gray-600">Black</span>
                </div>
                <p className="text-xs text-gray-500 mt-2">0xabcd...1234</p>
              </div>

              <div className="bg-gray-100 rounded-lg p-4">
                <h3 className="font-semibold text-gray-700 mb-2">Game Info</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Stake:</span>
                    <span className="font-medium">10 USDC</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Prize:</span>
                    <span className="font-medium text-green-600">19.9 USDC</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Rule:</span>
                    <span className="font-medium">American</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Center - Board */}
            <div className="space-y-4">
              {/* Turn Indicator */}
              <div className="bg-gray-100 rounded-lg p-4 text-center">
                <p className="text-sm text-gray-600 mb-2">Current Turn</p>
                <div
                  className={`inline-flex items-center space-x-2 px-4 py-2 rounded-lg ${
                    isMyTurn
                      ? "bg-green-100 text-green-800"
                      : "bg-gray-200 text-gray-600"
                  }`}
                >
                  <div
                    className={`w-3 h-3 rounded-full ${
                      currentTurn === PlayerColor.RED ? "bg-red-500" : "bg-black"
                    }`}
                  ></div>
                  <span className="font-medium">
                    {isMyTurn ? "Your Turn" : "Opponent's Turn"}
                  </span>
                </div>
              </div>

              {/* Board */}
              <CheckersBoard
                boardState={boardState}
                currentTurn={currentTurn}
                playerColor={playerColor}
                onMove={handleMove}
                disabled={!isMyTurn || gameStatus !== GameStatus.PLAYING}
              />
            </div>

            {/* Right Panel - Your Info */}
            <div className="space-y-4">
              <div className="bg-primary-50 rounded-lg p-4 border-2 border-primary-200">
                <h3 className="font-semibold text-primary-800 mb-2">You</h3>
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                  <span className="text-sm text-primary-700">Red</span>
                </div>
                <p className="text-xs text-primary-600 mt-2">0x1234...5678</p>
              </div>

              <div className="bg-gray-100 rounded-lg p-4">
                <h3 className="font-semibold text-gray-700 mb-2">Move History</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  <p className="text-sm text-gray-500">No moves yet</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Game Over Modal */}
        {gameStatus === GameStatus.COMPLETED && (
          <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
            <div className="bg-white rounded-2xl p-8 max-w-md w-full">
              <h2 className="text-3xl font-bold text-center mb-4">
                {winner === playerColor ? "You Won! 🎉" : "You Lost 😢"}
              </h2>
              <p className="text-center text-gray-600 mb-6">
                {winner === playerColor
                  ? "Congratulations! You won 19.9 USDC"
                  : "Better luck next time!"}
              </p>
              <button
                onClick={onBack}
                className="w-full bg-primary-600 hover:bg-primary-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
              >
                Back to Lobby
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
