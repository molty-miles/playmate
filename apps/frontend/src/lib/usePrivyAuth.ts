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

const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID;

/**
 * Fallback implementation used when Privy is not configured (e.g. CI builds).
 */
function usePrivyAuthDisabled(): UsePrivyAuthReturn {
    const login = useCallback(() => {
        // no-op
    }, []);

    const logout = useCallback(async () => {
        // no-op
    }, []);

    const connectWallet = useCallback(() => {
        // no-op
    }, []);

    const ensureWalletConnected = useCallback(() => {
        // no-op
    }, []);

    const requireAuth = useCallback((callback: () => void) => {
        callback();
    }, []);

    return {
        isReady: true,
        isAuthenticated: false,
        isLoading: false,
        user: null,
        walletAddress: undefined,
        isFarcasterUser: false,
        login,
        logout,
        connectWallet,
        requireAuth,
        ensureWalletConnected,
    };
}

/**
 * Full Privy implementation for runtime environments.
 */
function usePrivyAuthEnabled(): UsePrivyAuthReturn {
    const { ready, authenticated, login, logout, user, connectWallet } = usePrivy();

    const { wallets } = useWallets();

    // Get the embedded or connected wallet address
    const walletAddress = useMemo(() => {
        if (!wallets || wallets.length === 0) return undefined;
        // Prefer embedded wallet, fallback to first connected wallet
        const embedded = wallets.find((w) => w.walletClientType === "privy");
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
        const farcasterData = user.farcaster
            ? {
                farcasterFid: user.farcaster.fid ?? undefined,
                farcasterUsername: user.farcaster.username || undefined,
                farcasterDisplayName: user.farcaster.displayName || undefined,
                farcasterPfp: user.farcaster.pfp || undefined,
            }
            : {};

        return {
            id: user.id,
            email: user.email?.address,
            // Prefer Farcaster display name, then Twitter, then Google
            name:
                user.farcaster?.displayName ||
                user.farcaster?.username ||
                user.twitter?.name ||
                user.google?.name ||
                undefined,
            // Prefer Farcaster pfp, then Twitter
            avatar: user.farcaster?.pfp || user.twitter?.profilePictureUrl || undefined,
            walletAddress,
            loginMethod,
            ...farcasterData,
        };
    }, [user, walletAddress]);

    // Explore-first: require auth before performing action
    const requireAuth = useCallback(
        (callback: () => void) => {
            if (authenticated) {
                callback();
            } else {
                // Login, then execute callback when authenticated
                login();
                // Note: callback will need to be re-triggered after login completes
                // The calling component should handle this via useEffect
            }
        },
        [authenticated, login]
    );

    /**
     * Ensure user has a connected wallet.
     * - If not authenticated: shows full login modal with social options
     * - If authenticated but no wallet: shows wallet connection modal (except in Farcaster)
     * - If authenticated with wallet: does nothing (wallet already connected)
     * 
     * In Farcaster frames, the modal can't load due to CSP restrictions.
     * Users authenticated via Farcaster should already have a wallet from the auto-login flow.
     */
    const ensureWalletConnected = useCallback(() => {
        // Check if we're in a Farcaster frame (modal won't work there)
        const isInFarcasterFrame = typeof window !== "undefined" && (
            window !== window.parent || // in iframe
            document.referrer.includes("warpcast.com") ||
            document.referrer.includes("farcaster.xyz")
        );

        if (!authenticated) {
            // Not logged in at all - show full login modal with social options
            // In Farcaster, this will be handled by the auto-login flow
            if (!isInFarcasterFrame) {
                login();
            }
            // In Farcaster frame, auto-login should trigger automatically
        } else if (!walletAddress) {
            // Logged in but no wallet connected
            if (isInFarcasterFrame) {
                // In Farcaster, we can't show the modal - log a warning
                // Users should have a wallet from Farcaster auth
                console.warn("In Farcaster frame but no wallet connected. Farcaster auth should provide a wallet.");
            } else {
                // Outside Farcaster - prompt to connect wallet
                connectWallet();
            }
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

export const usePrivyAuth = PRIVY_APP_ID ? usePrivyAuthEnabled : usePrivyAuthDisabled;
