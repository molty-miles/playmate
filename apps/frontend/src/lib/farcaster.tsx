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
  const [isFarcasterApp, setIsFarcasterApp] = useState(false);

  useEffect(() => {
    let isActive = true;
    let readySignaled = false;

    const signalReady = () => {
      if (readySignaled) return;
      try {
        sdk.actions.ready();
      } catch (error) {
        console.warn("Failed to signal Farcaster ready state:", error);
      }
      readySignaled = true;
    };

    const initFarcaster = async () => {
      if (typeof window === "undefined") {
        if (isActive) {
          setIsReady(true);
        }
        return;
      }

      const userAgent = window.navigator.userAgent ?? "";
      const isEmbedded = (() => {
        try {
          return window.parent !== window || window.self !== window.top;
        } catch (_error) {
          return true;
        }
      })();
      const isNativeFarcaster = /Farcaster|Warpcast/i.test(userAgent);
      const detected = isEmbedded || isNativeFarcaster;

      if (isActive) {
        setIsFarcasterApp(detected);
      }

      try {
        if (detected) {
          // Signal ready immediately to dismiss splash screen
          signalReady();
          
          // Then fetch context in parallel
          const ctx = await sdk.context;
          if (isActive) {
            setContext(ctx);
          }
        }
      } catch (error) {
        console.error("Failed to initialize Farcaster SDK:", error);
        if (detected) {
          // Ensure ready is signaled even on error
          signalReady();
        }
      } finally {
        if (isActive) {
          setIsReady(true);
        }
      }
    };

    initFarcaster();

    return () => {
      isActive = false;
    };
  }, []);

  return {
    context,
    isReady,
    isFarcaster: isFarcasterApp,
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
