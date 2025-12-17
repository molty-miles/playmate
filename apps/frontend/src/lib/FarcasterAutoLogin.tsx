"use client";

import { useEffect, useRef, useCallback } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useLoginToMiniApp } from "@privy-io/react-auth/farcaster";
import { useFarcasterMiniAppContext } from "./FarcasterMiniAppProvider";

/**
 * Component that handles automatic Farcaster Mini App login.
 * 
 * This component uses Privy's useLoginToMiniApp hook to authenticate
 * users seamlessly when running inside a Farcaster frame.
 * 
 * It should be placed inside both PrivyProvider and FarcasterMiniAppProvider.
 */
export function FarcasterAutoLogin() {
    const { ready, authenticated } = usePrivy();
    const { isInFarcasterFrame, isReady: farcasterReady } = useFarcasterMiniAppContext();
    const { initLoginToMiniApp, loginToMiniApp } = useLoginToMiniApp();
    const loginAttemptedRef = useRef(false);
    const isLoggingInRef = useRef(false);

    const performLogin = useCallback(async () => {
        if (isLoggingInRef.current) return;
        isLoggingInRef.current = true;

        try {
            console.log("🔐 Starting Farcaster Mini App login...");

            // Get nonce from Privy
            const { nonce } = await initLoginToMiniApp();
            console.log("📝 Got nonce from Privy");

            // Request signature from Farcaster
            const sdkModule = await import("@farcaster/miniapp-sdk");
            const sdk = sdkModule.default || sdkModule;

            const result = await sdk.actions.signIn({ nonce });
            console.log("✍️ Got signature from Farcaster");

            // Complete login with Privy
            await loginToMiniApp({
                message: result.message,
                signature: result.signature,
            });

            console.log("✅ Farcaster Mini App login complete!");
        } catch (err) {
            console.error("Farcaster Mini App login failed:", err);
        } finally {
            isLoggingInRef.current = false;
        }
    }, [initLoginToMiniApp, loginToMiniApp]);

    useEffect(() => {
        // Only attempt login if:
        // 1. We're in a Farcaster frame
        // 2. Farcaster SDK is ready
        // 3. Privy is ready
        // 4. User is not already authenticated
        // 5. We haven't already attempted login
        if (
            isInFarcasterFrame &&
            farcasterReady &&
            ready &&
            !authenticated &&
            !loginAttemptedRef.current
        ) {
            loginAttemptedRef.current = true;
            performLogin();
        }
    }, [isInFarcasterFrame, farcasterReady, ready, authenticated, performLogin]);

    // This component renders nothing - it just handles the login flow
    return null;
}
