"use client";

import { BrutalistButton } from "@/components/ui/neo/BrutalistButton";
import { MacWindow } from "@/components/ui/neo/MacWindow";
import { AlertCircle } from "lucide-react";

interface ForfeitDialogProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ForfeitDialog({ onCancel, onConfirm }: ForfeitDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <MacWindow title="WARNING" className="w-full max-w-md bg-neo-white shadow-2xl">
        <div className="flex items-center gap-4 mb-4 border-2 border-neo-black p-4 bg-red-100">
          <AlertCircle className="h-8 w-8 text-red-600" />
          <h3 className="font-mono font-bold text-lg uppercase text-red-900">Forfeit Match?</h3>
        </div>
        <p className="font-mono text-sm mb-6 px-2">
          Exiting now will result in an AUTOMATIC FORFEIT. Your opponent will be declared the winner.
        </p>
        <div className="flex gap-3">
          <BrutalistButton className="flex-1 bg-neo-white" onClick={onCancel}>
            CANCEL
          </BrutalistButton>
          <BrutalistButton
            className="flex-1 bg-red-600 text-white border-red-900"
            onClick={onConfirm}
          >
            FORFEIT
          </BrutalistButton>
        </div>
      </MacWindow>
    </div>
  );
}
