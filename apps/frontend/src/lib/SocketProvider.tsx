"use client";

import { ReactNode, useEffect } from "react";
import { useSocket } from "./useSocket";
import { useTurnstile } from "@/hooks/useTurnstile";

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
 */
export function SocketProvider({
  children,
  farcaster_id,
  wallet_address,
}: SocketProviderProps) {
  // Obtain a Turnstile human-verification token before connecting.
  // `ready` is true immediately when NEXT_PUBLIC_TURNSTILE_SITE_KEY is absent.
  const { token: turnstile_token, ready: turnstileReady } = useTurnstile();

  // Pass auth only after Turnstile is ready AND we have a valid token.
  // This prevents connecting without a token which would fail on the backend.
  const auth = turnstileReady && turnstile_token
    ? { farcaster_id, wallet_address, turnstile_token }
    : undefined;

  if (!auth) {
    console.log("[SocketProvider] Waiting for Turnstile:", { turnstileReady, hasToken: !!turnstile_token });
  }

  const { isConnected, error } = useSocket(auth);

  useEffect(() => {
    if (isConnected) {
      console.log("✅ Socket connection status: Connected");
    } else {
      console.log("❌ Socket connection status: Disconnected");
    }
    if (error) {
      console.error("Socket error:", error.message);
    }
  }, [isConnected, error]);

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
