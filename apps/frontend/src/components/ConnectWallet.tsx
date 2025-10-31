"use client";

import { useState } from "react";
import { useConnect, useAccount } from "wagmi";
import { AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

export function ConnectWallet() {
  const { connectors, connect } = useConnect();
  const { isConnecting } = useAccount();
  const [error, setError] = useState<string | null>(null);

  const handleConnect = async () => {
    try {
      setError(null);
      const connector = connectors[0];
      if (connector) {
        connect({ connector });
      } else {
        setError("No wallet connector available");
      }
    } catch (err: any) {
      if (
        err.message?.includes("Cannot set property ethereum") ||
        err.message?.includes("another Ethereum wallet")
      ) {
        setError(
          "Multiple wallet extensions detected. Please disable other wallet extensions and try again."
        );
      } else {
        setError(err.message || "Failed to connect wallet");
      }
    }
  };

  return (
    <div className="space-y-4 text-center">
      <Button onClick={handleConnect} disabled={isConnecting} size="lg" className="w-full">
        {isConnecting ? "Connecting..." : "Connect Wallet"}
      </Button>

      {error && (
        <div
          className="flex items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm text-white"
          style={{
            borderColor: "var(--error)",
            background: "rgba(244, 67, 54, 0.2)",
          }}
        >
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
        Connect your wallet to start playing checkers for USDC stakes
      </p>
    </div>
  );
}
