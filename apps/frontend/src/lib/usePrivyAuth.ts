"use client";

import { usePrivy, useWallets } from "@privy-io/react-auth";
import { useCallback, useMemo } from "react";

export interface PrivyAuthUser {
    id: string;
    email?: string;
    name?: string;
    avatar?: string;
    walletAddress?: string;
    loginMethod?: "google" | "twitter" | "discord" | "email" | "farcaster" | "wallet";
    // Farcaster-specific data
    farcasterFid?: number;
    farcasterUsername?: string;
    farcasterDisplayName?: string;
    farcasterPfp?: string;
}

export interface UsePrivyAuthReturn {
    // State
    isReady: boolean;
    isAuthenticated: boolean;
    isLoading: boolean;
    user: PrivyAuthUser | null;
    walletAddress: string | undefined;

    // Farcaster-specific
    isFarcasterUser: boolean;

    // Actions
    login: () => void;
    logout: () => Promise<void>;
    connectWallet: () => void;
    ensureWalletConnected: () => void;

    // Explore-first helpers
    requireAuth: (callback: () => void) => void;
}

/**
 * Custom hook for Privy authentication with explore-first UX.
 * Users can browse the app without connecting; auth is triggered when needed.
 * Supports all Privy login methods including Farcaster with profile data.
 */
export function usePrivyAuth(): UsePrivyAuthReturn {
    const {
        ready,
        authenticated,
        login,
        logout,
        user,
        connectWallet
    } = usePrivy();

    const { wallets } = useWallets();

    // Get the embedded or connected wallet address
    const walletAddress = useMemo(() => {
        if (!wallets || wallets.length === 0) return undefined;
        // Prefer embedded wallet, fallback to first connected wallet
        const embedded = wallets.find(w => w.walletClientType === "privy");
        return embedded?.address || wallets[0]?.address;
    }, [wallets]);

    // Check if user logged in via Farcaster
    const isFarcasterUser = useMemo(() => {
        return !!user?.farcaster;
    }, [user]);

    // Map Privy user to our user type with enhanced Farcaster support
    const mappedUser = useMemo((): PrivyAuthUser | null => {
        if (!user) return null;

        // Determine login method
        let loginMethod: PrivyAuthUser["loginMethod"];
        if (user.google) loginMethod = "google";
        else if (user.twitter) loginMethod = "twitter";
        else if (user.discord) loginMethod = "discord";
        else if (user.email) loginMethod = "email";
        else if (user.farcaster) loginMethod = "farcaster";
        else loginMethod = "wallet";

        // Extract Farcaster-specific data if available
        const farcasterData = user.farcaster ? {
            farcasterFid: user.farcaster.fid ?? undefined,
            farcasterUsername: user.farcaster.username || undefined,
            farcasterDisplayName: user.farcaster.displayName || undefined,
            farcasterPfp: user.farcaster.pfp || undefined,
        } : {};

        return {
            id: user.id,
            email: user.email?.address,
            // Prefer Farcaster display name, then Twitter, then Google
            name: user.farcaster?.displayName || user.farcaster?.username || user.twitter?.name || user.google?.name || undefined,
            // Prefer Farcaster pfp, then Twitter
            avatar: user.farcaster?.pfp || user.twitter?.profilePictureUrl || undefined,
            walletAddress,
            loginMethod,
            ...farcasterData,
        };
    }, [user, walletAddress]);

    // Explore-first: require auth before performing action
    const requireAuth = useCallback((callback: () => void) => {
        if (authenticated) {
            callback();
        } else {
            // Login, then execute callback when authenticated
            login();
            // Note: callback will need to be re-triggered after login completes
            // The calling component should handle this via useEffect
        }
    }, [authenticated, login]);

    /**
     * Ensure user has a connected wallet.
     * - If not authenticated: shows full login modal with social options
     * - If authenticated but no wallet: shows wallet connection modal
     * - If authenticated with wallet: does nothing (wallet already connected)
     */
    const ensureWalletConnected = useCallback(() => {
        if (!authenticated) {
            // Not logged in at all - show full login modal with social options
            login();
        } else if (!walletAddress) {
            // Logged in but no wallet connected - prompt to connect wallet
            connectWallet();
        }
        // If authenticated and has wallet, no action needed
    }, [authenticated, walletAddress, login, connectWallet]);

    return {
        isReady: ready,
        isAuthenticated: authenticated,
        isLoading: !ready,
        user: mappedUser,
        walletAddress,
        isFarcasterUser,
        login,
        logout,
        connectWallet,
        requireAuth,
        ensureWalletConnected,
    };
}

