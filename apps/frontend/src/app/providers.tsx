"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider, useAccount, useConnect } from "wagmi";
import { config } from "@/lib/wagmi";
import { useState, useEffect, useMemo } from "react";
import { ThemeProvider } from "@/lib/ThemeContext";
import { useSocket } from "@/lib/useSocket";
import { BackgroundMusic } from "@/components/BackgroundMusic";
import { useFarcasterContext } from "@/lib/farcaster";

function SocketInitializer({ children }: { children: React.ReactNode }) {
  const { address, isConnected } = useAccount();
  const { connect, connectors } = useConnect();
  const { context, isFarcaster, user, isReady } = useFarcasterContext();
  const [isMounted, setIsMounted] = useState(false);
  const [autoConnectAttempted, setAutoConnectAttempted] = useState(false);

  // Ensure client-side only rendering to avoid hydration errors
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Auto-connect wallet when in Farcaster environment
  useEffect(() => {
    if (!isMounted || !isReady || autoConnectAttempted || isConnected) return;
    
    if (isFarcaster && user && connectors.length > 0) {
      console.log("🎯 Farcaster detected, auto-connecting wallet for FID:", user.fid);
      setAutoConnectAttempted(true);
      
      // Connect using the first available connector (injected wallet)
      try {
        connect({ connector: connectors[0] });
      } catch (error) {
        console.error("Failed to auto-connect Farcaster wallet:", error);
      }
    }
  }, [isMounted, isReady, isFarcaster, user, isConnected, autoConnectAttempted, connect, connectors]);

  // Memoize auth data to prevent unnecessary re-renders
  const auth = useMemo(() => {
    if (!isMounted || !isConnected || !address) return undefined;
    return {
      farcaster_id: isFarcaster && user ? user.fid.toString() : address,
      wallet_address: address,
    };
  }, [isMounted, isConnected, address, isFarcaster, user]);

  // Initialize socket when wallet is connected
  useSocket(auth);

  useEffect(() => {
    if (isMounted && isConnected && address) {
      console.log("🔌 Initializing socket for wallet:", address);
      if (isFarcaster && user) {
        console.log("📱 Farcaster user:", user.username || user.fid);
      }
    }
  }, [isMounted, isConnected, address, isFarcaster, user]);

  // Don't initialize socket until mounted client-side
  if (!isMounted) {
    return <>{children}</>;
  }

  return (
    <>
      {children}
      {/* Background music plays after login (when connected) */}
      {isConnected && <BackgroundMusic />}
    </>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          {isMounted ? (
            <SocketInitializer>
              {children}
            </SocketInitializer>
          ) : (
            children
          )}
        </ThemeProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
