"use client";

import { useEffect, useState } from "react";
import sdk from "@farcaster/miniapp-sdk";

// Import type from miniapp-sdk
type MiniAppContext = {
  client: {
    platformType?: string;
    clientFid: number;
    added: boolean;
    notificationDetails?: unknown;
    safeAreaInsets?: {
      top: number;
      bottom: number;
      left: number;
      right: number;
    };
  };
  user: {
    fid: number;
    username?: string;
    displayName?: string;
    pfpUrl?: string;
    location?: {
      placeId: string;
      description: string;
    };
  };
  location?: unknown;
  features?: {
    haptics: boolean;
    cameraAndMicrophoneAccess?: boolean;
  };
};

export function useFarcasterContext() {
  const [context, setContext] = useState<MiniAppContext | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const initFarcaster = async () => {
      try {
        // Check if running in Farcaster
        const isFarcasterContext = window.self !== window.top;
        
        if (isFarcasterContext) {
          // Initialize Farcaster SDK
          const ctx = await sdk.context;
          setContext(ctx);
          
          // Signal to Farcaster that the frame is ready
          sdk.actions.ready();
        }
        
        setIsReady(true);
      } catch (error) {
        console.error("Failed to initialize Farcaster SDK:", error);
        setIsReady(true);
      }
    };

    initFarcaster();
  }, []);

  return {
    context,
    isReady,
    isFarcaster: context !== null,
    user: context?.user,
  };
}

export function openUrl(url: string) {
  if (typeof window !== "undefined" && sdk) {
    sdk.actions.openUrl(url);
  } else {
    window.open(url, "_blank");
  }
}

export function close() {
  if (typeof window !== "undefined" && sdk) {
    sdk.actions.close();
  }
}
