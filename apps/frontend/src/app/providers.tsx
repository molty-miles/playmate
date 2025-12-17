"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider as PrivyWagmiProvider } from "@privy-io/wagmi";
import { WagmiProvider as WagmiProviderCore, createConfig as createWagmiConfig, http, useAccount } from "wagmi";
import { config as privyWagmiConfig } from "@/lib/wagmi";
import { useState, useEffect, useMemo, useRef } from "react";
import { ThemeProvider } from "@/lib/ThemeContext";
import { useSocket } from "@/lib/useSocket";
import { BackgroundMusic } from "@/components/BackgroundMusic";
import { usePrivyAuth } from "@/lib/usePrivyAuth";
import { PrivyProvider } from "@privy-io/react-auth";
import { base, baseSepolia } from "wagmi/chains";
import { Toaster } from "sonner";
import { FarcasterMiniAppProvider } from "@/lib/FarcasterMiniAppProvider";
import { FarcasterAutoLogin } from "@/lib/FarcasterAutoLogin";

// Determine the chain based on environment
const chainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID) || 84532;
const defaultChain = chainId === 8453 ? base : baseSepolia;

function SocketInitializer({ children }: { children: React.ReactNode }) {
  const { address, isConnected } = useAccount();
  const { user, isAuthenticated, isFarcasterUser } = usePrivyAuth();
  const [isMounted, setIsMounted] = useState(false);

  // Ensure client-side only rendering to avoid hydration errors
  useEffect(() => {
    setIsMounted(true);

    // Handle unhandled promise rejections globally
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      console.error("Unhandled promise rejection:", {
        reason: event.reason,
        promise: event.promise,
      });

      // Log detailed error information for debugging
      if (event.reason instanceof Error) {
        console.error("Error details:", {
          name: event.reason.name,
          message: event.reason.message,
          stack: event.reason.stack,
        });
      }
    };

    window.addEventListener("unhandledrejection", handleUnhandledRejection);

    return () => {
      window.removeEventListener("unhandledrejection", handleUnhandledRejection);
    };
  }, []);

  // Memoize auth data - allow anonymous connections for explore mode
  const auth = useMemo(() => {
    if (!isMounted) return undefined;

    // For connected users (via Privy/Wallet)
    if (isConnected && address && user) {
      return {
        // Use Farcaster FID if available, otherwise wallet address
        farcaster_id: isFarcasterUser && user.farcasterFid ? user.farcasterFid.toString() : address,
        wallet_address: address,
        username: user.name,
        display_name: user.name,
        pfp_url: user.avatar,
      };
    } else if (isConnected && address) {
      // Fallback if Privy user object isn't fully ready but Wagmi is connected
      return {
        farcaster_id: address,
        wallet_address: address,
        username: undefined,
        display_name: undefined,
        pfp_url: undefined,
      };
    }

    // For anonymous users (explore mode), generate a session-based ID
    // This allows them to connect to backend for practice games, music, etc.
    if (typeof window !== 'undefined') {
      let sessionId = sessionStorage.getItem('anonymous_session_id');
      if (!sessionId) {
        sessionId = `anon_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        sessionStorage.setItem('anonymous_session_id', sessionId);
      }
      return {
        farcaster_id: sessionId,
        wallet_address: sessionId, // Use session ID as placeholder
        username: 'Guest',
        display_name: 'Guest Player',
        pfp_url: undefined,
      };
    }

    return undefined;
  }, [isMounted, isConnected, address, user, isFarcasterUser]);

  // Initialize socket for all users (connected or anonymous)
  useSocket(auth);

  useEffect(() => {
    if (isMounted && isConnected && address) {
      console.log("🔌 Socket connection initiated for wallet:", address);
      if (isFarcasterUser && user) {
        console.log("📱 Farcaster user:", user.name || user.farcasterFid);
      }
    } else if (isMounted && auth) {
      console.log("🔌 Socket connection initiated for anonymous user");
    }
  }, [isMounted, isConnected, address, isFarcasterUser, user, auth]);

  // Don't initialize socket until mounted client-side
  if (!isMounted) {
    return <>{children}</>;
  }

  // Always enable BackgroundMusic for explore-first UX
  return <BackgroundMusic>{children}</BackgroundMusic>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30 * 1000, // 30 seconds - reduce unnecessary refetches
        gcTime: 5 * 60 * 1000, // 5 minutes garbage collection
        retry: 2,
        retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
        refetchOnWindowFocus: false, // Prevent refetch when switching tabs
        refetchOnReconnect: 'always', // Always refetch on reconnect for data freshness
      },
      mutations: {
        retry: 1,
      },
    },
  }));
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const privyAppId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;

  const fallbackWagmiConfig = useMemo(() => {
    const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL || "https://sepolia.base.org";

    return createWagmiConfig({
      chains: [base, baseSepolia],
      transports: {
        [base.id]: http(rpcUrl, { timeout: 60_000 }),
        [baseSepolia.id]: http(rpcUrl, { timeout: 60_000 }),
      },
      ssr: true,
    });
  }, []);

  const SelectedWagmiProvider = privyAppId ? (PrivyWagmiProvider as any) : (WagmiProviderCore as any);
  const selectedWagmiConfig = privyAppId ? privyWagmiConfig : fallbackWagmiConfig;

  const appProviders = (
    <QueryClientProvider client={queryClient}>
      <SelectedWagmiProvider config={selectedWagmiConfig}>
        <ThemeProvider>
          {isMounted ? (
            <SocketInitializer>
              {children}
              <Toaster position="top-center" richColors />
            </SocketInitializer>
          ) : (
            children
          )}
        </ThemeProvider>
      </SelectedWagmiProvider>
    </QueryClientProvider>
  );

  // Allow builds (and local dev) to succeed even when Privy isn't configured.
  if (!privyAppId) {
    return appProviders;
  }

  return (
    <PrivyProvider
      appId={privyAppId}
      config={{
        // Appearance
        appearance: {
          theme: "dark",
          accentColor: "#6366f1",
          logo: "/logo.png",
        },
        // Login methods
        loginMethods: ["email", "google", "twitter", "discord", "farcaster", "wallet"],
        // Embedded wallet configuration
        embeddedWallets: {
          ethereum: {
            createOnLogin: "users-without-wallets",
          },
        },
        // Default chain
        defaultChain: defaultChain,
        // Supported chains
        supportedChains: [base, baseSepolia],
      }}
    >
      <FarcasterMiniAppProvider>
        <FarcasterAutoLogin />
        {appProviders}
      </FarcasterMiniAppProvider>
    </PrivyProvider>
  );
}
