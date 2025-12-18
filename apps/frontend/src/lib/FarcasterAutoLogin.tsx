"use client";

import { useEffect, useRef, useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import { useLoginToMiniApp } from "@privy-io/react-auth/farcaster";
import miniappSdk from "@farcaster/miniapp-sdk";

/**
 * FarcasterAutoLogin - Handles seamless login in Farcaster Mini App context
 * 
 * Based on official Privy starter: https://github.com/privy-io/examples/tree/main/examples/privy-next-farcaster-mini-app
 * 
 * This component:
 * 1. Signals the Mini App SDK is ready
 * 2. Automatically logs in users via Farcaster when in a frame context
 * 3. Falls back to normal Privy auth outside of Farcaster
 */
export function FarcasterAutoLogin() {
  const { ready, authenticated } = usePrivy();
  const { initLoginToMiniApp, loginToMiniApp } = useLoginToMiniApp();
  const [isSDKLoaded, setIsSDKLoaded] = useState(false);
  const loginAttemptedRef = useRef(false);

  // Signal to Farcaster that the Mini App is ready
  useEffect(() => {
    if (miniappSdk && !isSDKLoaded) {
      setIsSDKLoaded(true);
      miniappSdk.actions.ready();
      console.log("🔵 Farcaster Mini App SDK ready");
    }
  }, [isSDKLoaded]);

  // Auto-login when in Farcaster context
  useEffect(() => {
    // Only attempt login once, when Privy is ready and user is not authenticated
    if (!ready || authenticated || loginAttemptedRef.current) {
      return;
    }

    const performLogin = async () => {
      loginAttemptedRef.current = true;
      
      try {
        console.log("🔐 Starting Farcaster Mini App login...");
        
        // Initialize a new login attempt to get a nonce for the Farcaster wallet to sign
        const { nonce } = await initLoginToMiniApp();
        console.log("📝 Got nonce from Privy");
        
        // Request a signature from Farcaster
        const result = await miniappSdk.actions.signIn({ nonce });
        console.log("✍️ Got signature from Farcaster");
        
        // Send the received signature from Farcaster to Privy for authentication
        await loginToMiniApp({
          message: result.message,
          signature: result.signature,
        });
        
        console.log("✅ Farcaster Mini App login complete!");
      } catch (err) {
        console.error("Farcaster Mini App login failed:", err);
        // Reset flag to allow retry on next render if needed
        loginAttemptedRef.current = false;
      }
    };

    performLogin();
  }, [ready, authenticated, initLoginToMiniApp, loginToMiniApp]);

  // This component renders nothing - it just handles the login flow
  return null;
}
