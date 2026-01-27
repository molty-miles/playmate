"use client";

import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { MacWindow } from "@/components/ui/neo/MacWindow";
import { SettlementButton } from "./SettlementButton";
import { Crown, Equal, RotateCcw, Trophy } from "lucide-react";
import { PlayerColor } from "@playmate/shared-types";

interface GameOverModalProps {
  winner: string | null;
  didIWin: boolean;
  prizeAmount: number;
  contractGameId?: string | null;
  playerColor: PlayerColor | null;
  isFreePlay: boolean;
  onReplay: () => void;
  onLobby: () => void;
}

export function GameOverModal({
  winner,
  didIWin,
  prizeAmount,
  contractGameId,
  playerColor,
  isFreePlay,
  onReplay,
  onLobby,
}: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <MacWindow title="GAME OVER" className="w-full max-w-md bg-neo-white shadow-2xl">
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center gap-3 text-2xl font-bold uppercase tracking-wider text-neo-black">
            {winner === null ? (
              <Equal className="h-8 w-8" />
            ) : didIWin ? (
              <Trophy className="h-8 w-8 text-yellow-500" />
            ) : (
              <Crown className="h-8 w-8 text-neo-black" />
            )}
            <span>{winner === null ? "DRAW" : didIWin ? "VICTORY" : "GAME OVER"}</span>
          </div>
          <p className="font-mono text-sm text-gray-700">
            {winner === null
              ? "Stakes returned to both players."
              : didIWin
                ? `You won \${prizeAmount.toFixed(2)} USDC!`
                : "Better luck next time."}
          </p>

          {!isFreePlay && contractGameId && (
            <div className="py-2">
              <SettlementButton
                gameId={contractGameId}
                winner={
                  winner === null
                    ? "draw"
                    : didIWin
                    ? playerColor === PlayerColor.RED
                      ? "host"
                      : "opponent"
                    : playerColor === PlayerColor.RED
                    ? "opponent"
                    : "host"
                }
                isWinner={didIWin}
                onSuccess={() => console.log("Settled!")}
              />
            </div>
          )}

          <div className="flex gap-3">
            <BrutalistButton className="flex-1 bg-neo-white" onClick={onReplay}>
              <RotateCcw className="h-5 w-5 mr-2" />
              {isFreePlay ? "RESTART" : "REPLAY"}
            </BrutalistButton>
            <BrutalistButton className="flex-1 bg-neo-black text-neo-white" onClick={onLobby}>
              LOBBY
            </BrutalistButton>
          </div>
        </div>
      </MacWindow>
    </div>
  );
}
