"use client";

import { createContext, useContext, ReactNode } from "react";

/**
 * Farcaster Mini App Context
 * 
 * This is a simple context that can be extended to provide
 * Farcaster-specific state throughout the app if needed.
 * 
 * The actual login handling is done by FarcasterAutoLogin component.
 */

interface FarcasterMiniAppContextValue {
    // Can be extended to include Farcaster-specific state if needed
}

const FarcasterMiniAppContext = createContext<FarcasterMiniAppContextValue>({});

export function useFarcasterMiniAppContext() {
    return useContext(FarcasterMiniAppContext);
}

interface FarcasterMiniAppProviderProps {
    children: ReactNode;
}

/**
 * Provider that wraps the app to enable Farcaster Mini App functionality.
 * Must be rendered inside PrivyProvider.
 * 
 * The actual login is handled by FarcasterAutoLogin component which uses
 * the useLoginToMiniApp hook from @privy-io/react-auth/farcaster.
 */
export function FarcasterMiniAppProvider({ children }: FarcasterMiniAppProviderProps) {
    return (
        <FarcasterMiniAppContext.Provider value={{}}>
            {children}
        </FarcasterMiniAppContext.Provider>
    );
}
