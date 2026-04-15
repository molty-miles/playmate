"use client";

/**
 * useTurnstile — Cloudflare Turnstile human-verification hook.
 *
 * Renders an invisible Turnstile widget in a hidden div and returns a fresh
 * challenge token.  The token is passed to the socket handshake so the backend
 * can verify the user is human before allowing a connection.
 *
 * Configuration:
 *   NEXT_PUBLIC_TURNSTILE_SITE_KEY — Cloudflare site key (public, safe in bundle)
 *   If absent the hook returns undefined and the socket connects without a token,
 *   which the backend treats as "Turnstile not configured → allow".
 *
 * Token lifecycle:
 *   - Cloudflare tokens expire after 5 minutes
 *   - This hook refreshes the token every 4 minutes automatically
 *   - On unmount the widget is cleaned up
 */

import { useEffect, useRef, useState, useCallback } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: string | HTMLElement,
        options: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          size?: "normal" | "compact" | "invisible";
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: (errorCode?: string) => void;
        }
      ) => string; // returns widgetId
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
    onloadTurnstileCallback?: () => void;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const TOKEN_REFRESH_MS = 4 * 60 * 1000; // 4 minutes (tokens expire at 5)
const SCRIPT_ID = "cf-turnstile-script";

export function useTurnstile() {
  const [token, setToken] = useState<string | undefined>(undefined);
  const [ready, setReady] = useState(!SITE_KEY); // ready immediately if not configured
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const refreshTimerRef = useRef<NodeJS.Timeout | null>(null);

  const renderWidget = useCallback(() => {
    if (!window.turnstile || !containerRef.current || !SITE_KEY) {
      console.log("[Turnstile] Skipping render:", { hasTurnstile: !!window.turnstile, hasContainer: !!containerRef.current, siteKey: !!SITE_KEY });
      return;
    }

    console.log("[Turnstile] Rendering widget with site key:", SITE_KEY);

    // Clean up any existing widget
    if (widgetIdRef.current) {
      try { window.turnstile.remove(widgetIdRef.current); } catch { /* ignore */ }
      widgetIdRef.current = null;
    }

    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: SITE_KEY,
      size: "invisible",
      theme: "auto",
      callback: (newToken) => {
        console.log("[Turnstile] Token obtained:", newToken?.substring(0, 20) + "...");
        setToken(newToken);
        setReady(true);

        // Schedule token refresh before it expires
        if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = setTimeout(() => {
          if (widgetIdRef.current) {
            window.turnstile?.reset(widgetIdRef.current);
          }
        }, TOKEN_REFRESH_MS);
      },
      "expired-callback": () => {
        console.log("[Turnstile] Token expired");
        setToken(undefined);
        setReady(false);
        if (widgetIdRef.current) {
          window.turnstile?.reset(widgetIdRef.current);
        }
      },
      "error-callback": (errorCode?: string) => {
        console.warn("[Turnstile] Error callback:", errorCode);
        setReady(true);
      },
    });
  }, []);

  useEffect(() => {
    if (!SITE_KEY) return; // Not configured — skip entirely

    // Create a hidden container div for the widget
    if (!containerRef.current) {
      const div = document.createElement("div");
      div.style.display = "none";
      div.setAttribute("aria-hidden", "true");
      document.body.appendChild(div);
      containerRef.current = div;
    }

    // If the Turnstile script is already loaded, render immediately
    if (window.turnstile) {
      renderWidget();
      return;
    }

    // Load the Cloudflare script once (idempotent)
    if (!document.getElementById(SCRIPT_ID)) {
      window.onloadTurnstileCallback = renderWidget;

      // Fail-safe: if script takes too long to load/execute, allow connection anyway
      const timeout = setTimeout(() => {
        if (!ready) {
          console.warn("[Turnstile] Script load timeout (5s), failing open");
          setReady(true);
        }
      }, 5000);

      const script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onloadTurnstileCallback&render=explicit";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    } else {
      // Script tag exists but window.turnstile not yet available — wait
      const timeout = setTimeout(() => {
        console.warn("[Turnstile] Script load timed out, failing open");
        setReady(true);
      }, 5000);

      const poll = setInterval(() => {
        if (window.turnstile) {
          clearInterval(poll);
          clearTimeout(timeout);
          renderWidget();
        }
      }, 100);
      return () => {
        clearInterval(poll);
        clearTimeout(timeout);
      };
    }

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      if (widgetIdRef.current) {
        try { window.turnstile?.remove(widgetIdRef.current); } catch { /* ignore */ }
      }
      if (containerRef.current && document.body.contains(containerRef.current)) {
        document.body.removeChild(containerRef.current);
        containerRef.current = null;
      }
    };
  }, [renderWidget]);

  return { token, ready };
}
