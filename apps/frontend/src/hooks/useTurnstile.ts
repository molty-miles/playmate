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

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const TOKEN_REFRESH_MS = 4 * 60 * 1000; // 4 minutes (tokens expire at 5)
const SCRIPT_ID = "cf-turnstile-script";

export function useTurnstile() {
  const [token, setToken] = useState<string | undefined>(undefined);
  const [ready, setReady] = useState(!SITE_KEY); // ready immediately if not configured
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const refreshTimerRef = useRef<NodeJS.Timeout | null>(null);

  const getTurnstile = useCallback(() => {
    if (typeof window === "undefined") return undefined;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (window as any).turnstile;
  }, []);

  const renderWidget = useCallback(() => {
    const ts = getTurnstile();
    if (!ts || !containerRef.current || !SITE_KEY) {
      console.log("[Turnstile] Skipping render:", { hasTurnstile: !!ts, hasContainer: !!containerRef.current, siteKey: !!SITE_KEY });
      return;
    }

    console.log("[Turnstile] Rendering widget with site key:", SITE_KEY);

    if (widgetIdRef.current) {
      try { ts.remove(widgetIdRef.current); } catch { /* ignore */ }
      widgetIdRef.current = null;
    }

    widgetIdRef.current = ts.render(containerRef.current, {
      sitekey: SITE_KEY,
      size: "invisible",
      theme: "auto",
      callback: (newToken: string) => {
        console.log("[Turnstile] Token obtained:", newToken?.substring(0, 20) + "...");
        setToken(newToken);
        setReady(true);

        if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = setTimeout(() => {
          const ts2 = getTurnstile();
          if (widgetIdRef.current && ts2) {
            ts2.reset(widgetIdRef.current);
          }
        }, TOKEN_REFRESH_MS);
      },
      "expired-callback": () => {
        console.log("[Turnstile] Token expired");
        setToken(undefined);
        setReady(false);
        const ts2 = getTurnstile();
        if (widgetIdRef.current && ts2) {
          ts2.reset(widgetIdRef.current);
        }
      },
      "error-callback": (errorCode?: string) => {
        console.warn("[Turnstile] Error callback:", errorCode);
        setReady(true);
      },
    });
  }, [getTurnstile]);

  useEffect(() => {
    if (!SITE_KEY) return;

    if (!containerRef.current) {
      const div = document.createElement("div");
      div.style.display = "none";
      div.setAttribute("aria-hidden", "true");
      document.body.appendChild(div);
      containerRef.current = div;
    }

    const ts = getTurnstile();
    if (ts) {
      renderWidget();
      return;
    }

    if (!document.getElementById(SCRIPT_ID)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).onloadTurnstileCallback = renderWidget;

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

      return () => {
        clearTimeout(timeout);
      };
    } else {
      const timeout = setTimeout(() => {
        console.warn("[Turnstile] Script load timed out, failing open");
        setReady(true);
      }, 5000);

      const poll = setInterval(() => {
        const ts = getTurnstile();
        if (ts) {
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
  }, [SITE_KEY, renderWidget, getTurnstile, ready]);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      const ts = getTurnstile();
      if (widgetIdRef.current && ts) {
        try { ts.remove(widgetIdRef.current); } catch { /* ignore */ }
      }
      if (containerRef.current && document.body.contains(containerRef.current)) {
        document.body.removeChild(containerRef.current);
        containerRef.current = null;
      }
    };
  }, [getTurnstile]);

  return { token, ready };
}
