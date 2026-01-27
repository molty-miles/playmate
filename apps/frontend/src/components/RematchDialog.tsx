"use client";

import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { MacWindow } from "@/components/ui/neo/MacWindow";
import { Loader2 } from "lucide-react";

interface RematchDialogProps {
  rematchRequestedBy: string | null;
  address?: string | `0x\${string}`;
  onDecline: () => void;
  onAccept: () => void;
  onCancel: () => void;
}

export function RematchDialog({
  rematchRequestedBy,
  address,
  onDecline,
  onAccept,
  onCancel,
}: RematchDialogProps) {
  if (!rematchRequestedBy) return null;

  const isIRequested = rematchRequestedBy === address;

  if (isIRequested) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
        <MacWindow title="STATUS" className="w-full max-w-md bg-neo-white">
          <div className="text-center space-y-4">
            <div className="flex items-center justify-center gap-3">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="font-bold uppercase">WAITING FOR OPPONENT...</span>
            </div>
            <BrutalistButton className="w-full mt-4" onClick={onCancel}>
              CANCEL REQUEST
            </BrutalistButton>
          </div>
        </MacWindow>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <MacWindow title="INCOMING TRANSMISSION" className="w-full max-w-md bg-neo-white">
        <div className="text-center space-y-4">
          <h3 className="font-bold uppercase text-lg">REMATCH REQUESTED</h3>
          <p className="font-mono text-sm">Opponent wants to run it back.</p>

          <div className="flex gap-3">
            <BrutalistButton className="flex-1 bg-neo-white" onClick={onDecline}>
              DECLINE
            </BrutalistButton>
            <BrutalistButton className="flex-1 bg-neo-black text-neo-white" onClick={onAccept}>
              ACCEPT
            </BrutalistButton>
          </div>
        </div>
      </MacWindow>
    </div>
  );
}
