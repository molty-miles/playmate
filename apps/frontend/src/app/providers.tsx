"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider, useAccount } from "wagmi";
import { config } from "@/lib/wagmi";
import { useState, useEffect, useMemo } from "react";
import { ThemeProvider } from "@/lib/ThemeContext";
import { useSocket } from "@/lib/useSocket";

function SocketInitializer({ children }: { children: React.ReactNode }) {
  const { address, isConnected } = useAccount();

  // Memoize auth data to prevent unnecessary re-renders
  const auth = useMemo(() => {
    if (!isConnected || !address) return undefined;
    return {
      farcaster_id: address, // Using wallet address as farcaster_id for now
      wallet_address: address,
    };
  }, [isConnected, address]);

  // Initialize socket when wallet is connected
  const { isConnected: socketConnected } = useSocket(auth);

  useEffect(() => {
    if (isConnected && address) {
      console.log("🔌 Initializing socket for wallet:", address);
    }
  }, [isConnected, address]);

  return <>{children}</>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <SocketInitializer>
            {children}
          </SocketInitializer>
        </ThemeProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
