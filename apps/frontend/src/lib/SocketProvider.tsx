"use client";

import { ReactNode, useEffect } from "react";
import { useSocket } from "./useSocket";

interface SocketProviderProps {
  children: ReactNode;
  farcaster_id: string;
  wallet_address: string;
}

/**
 * Provider component that initializes Socket.IO connection with Farcaster auth
 * Wrap your app with this component and pass Farcaster user data
 */
export function SocketProvider({
  children,
  farcaster_id,
  wallet_address,
}: SocketProviderProps) {
  // Initialize socket connection with auth data
  const { isConnected, error } = useSocket({
    farcaster_id,
    wallet_address,
  });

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
 * Development-only provider with mock Farcaster data
 * Replace this with real Farcaster auth in production
 */
export function MockSocketProvider({ children }: { children: ReactNode }) {
  // TODO: Replace with real Farcaster auth
  // For now, use mock data for development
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
