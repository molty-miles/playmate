"use client";

import { ReactNode, useEffect, useState, useMemo } from "react";
import { useSocket } from "./useSocket";
import { useTurnstile } from "@/hooks/useTurnstile";
import { useSignMessage, useAccount } from "wagmi";

interface SocketProviderProps {
  children: ReactNode;
  farcaster_id: string;
  wallet_address: string;
}

/**
 * Provider component that initializes Socket.IO connection with Farcaster auth.
 *
 * The socket connection is held until Cloudflare Turnstile has finished its
 * invisible background challenge and returned a token.  In environments where
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY is not configured the hook immediately signals
 * ready=true so there is no delay.
 * 
 * Additionally, it handles EIP-191 wallet verification for competitive games.
 */
export function SocketProvider({
  children,
  farcaster_id,
  wallet_address,
}: SocketProviderProps) {
  const { address, isConnected: isWalletConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [walletSignature, setWalletSignature] = useState<string | undefined>(undefined);
  const [walletSignatureMessage, setWalletSignatureMessage] = useState<string | undefined>(undefined);
  const [isSigning, setIsSigning] = useState(false);

  // Obtain a Turnstile human-verification token before connecting.
  // `ready` is true immediately when NEXT_PUBLIC_TURNSTILE_SITE_KEY is absent.
  const { token: turnstile_token, ready: turnstileReady } = useTurnstile();

  // Handle wallet verification signature for competitive games
  useEffect(() => {
    const signAuthMessage = async () => {
      if (!isWalletConnected || !address || walletSignature || isSigning) return;

      try {
        setIsSigning(true);
        const timestamp = new Date().toISOString();
        const message = `playmate:auth:${farcaster_id}:${timestamp}`;
        
        console.log("[SocketProvider] Requesting wallet verification signature...");
        const signature = await signMessageAsync({ message });
        
        setWalletSignature(signature);
        setWalletSignatureMessage(message);
        console.log("[SocketProvider] Wallet verification signature obtained");
      } catch (err) {
        console.error("[SocketProvider] Failed to sign auth message:", err);
      } finally {
        setIsSigning(false);
      }
    };

    signAuthMessage();
  }, [isWalletConnected, address, farcaster_id, signMessageAsync, walletSignature, isSigning]);

  // Pass auth only after Turnstile is ready.
  // If NEXT_PUBLIC_TURNSTILE_SITE_KEY is missing, turnstileReady is true and turnstile_token is undefined.
  // We should NOT block connection if turnstile_token is missing but ready is true.
  const auth = useMemo(() => {
    if (!turnstileReady) return undefined;

    return {
      farcaster_id,
      wallet_address,
      turnstile_token,
      wallet_signature: walletSignature,
      wallet_signature_message: walletSignatureMessage,
    };
  }, [turnstileReady, farcaster_id, wallet_address, turnstile_token, walletSignature, walletSignatureMessage]);

  if (!auth) {
    console.log("[SocketProvider] Waiting for Turnstile ready state...");
  }

  const { isConnected, error } = useSocket(auth);

  useEffect(() => {
    if (isConnected) {
      console.log("✅ Socket connection status: Connected", { 
        verified: !!walletSignature,
        hasTurnstile: !!turnstile_token 
      });
    } else {
      console.log("❌ Socket connection status: Disconnected");
    }
    if (error) {
      console.error("Socket error:", error.message);
    }
  }, [isConnected, error, walletSignature, turnstile_token]);

  return <>{children}</>;
}

/**
 * Development-only provider with mock Farcaster data.
 * Replace with real Farcaster auth in production.
 */
export function MockSocketProvider({ children }: { children: ReactNode }) {
  const mockAuth = {
    farcaster_id: "dev_user_123",
    wallet_address: "0x1234567890123456789012345678901234567890",
  };

  return (
    <SocketProvider
      farcaster_id={mockAuth.farcaster_id}
      wallet_address={mockAuth.wallet_address}
    >
      {children}
    </SocketProvider>
  );
}
