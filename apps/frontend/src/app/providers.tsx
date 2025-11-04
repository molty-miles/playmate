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
  const [retryCount, setRetryCount] = useState(0);

  // Ensure client-side only rendering to avoid hydration errors
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Auto-connect wallet when in Farcaster environment
  useEffect(() => {
    if (!isMounted || !isReady || isConnected) return;
    
    if (isFarcaster && user && connectors.length > 0) {
      if (!autoConnectAttempted) {
        console.log("🎯 Farcaster detected, auto-connecting wallet for FID:", user.fid);
        setAutoConnectAttempted(true);
        
        // Minimal delay to ensure wallet provider is ready
        const timer = setTimeout(() => {
          try {
            connect({ connector: connectors[0] });
          } catch (error) {
            console.error("Failed to auto-connect Farcaster wallet:", error);
            // Retry up to 3 times with minimal delay
            if (retryCount < 3) {
              console.log(`Retrying auto-connect (attempt ${retryCount + 1}/3)...`);
              setAutoConnectAttempted(false);
              setRetryCount(retryCount + 1);
            }
          }
        }, 50); // Reduced from 100ms to 50ms for faster connection
        
        return () => clearTimeout(timer);
      }
    } else if (!isFarcaster && autoConnectAttempted) {
      // Reset if we're not in Farcaster (shouldn't happen, but for safety)
      setAutoConnectAttempted(false);
      setRetryCount(0);
    }
  }, [isMounted, isReady, isFarcaster, user, isConnected, autoConnectAttempted, connect, connectors, retryCount]);

  // Memoize auth data to prevent unnecessary re-renders
  const auth = useMemo(() => {
    if (!isMounted || !isConnected || !address) return undefined;
    return {
      farcaster_id: isFarcaster && user ? user.fid.toString() : address,
      wallet_address: address,
      username: isFarcaster && user ? user.username : undefined,
      display_name: isFarcaster && user ? user.displayName : undefined,
      pfp_url: isFarcaster && user ? user.pfpUrl : undefined,
    };
  }, [isMounted, isConnected, address, isFarcaster, user]);

  // Initialize socket when wallet is connected (with optimistic connection)
  useSocket(auth);

  useEffect(() => {
    if (isMounted && isConnected && address) {
      console.log("🔌 Socket connection initiated for wallet:", address);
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
