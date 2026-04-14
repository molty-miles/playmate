/**
 * Cloudflare Turnstile server-side verification.
 *
 * Validates a Turnstile challenge token that the frontend obtained by rendering
 * the Cloudflare widget.  Verification is done server-side by calling the
 * Cloudflare siteverify endpoint with the secret key.
 *
 * Environment variables:
 *   TURNSTILE_SECRET_KEY — Cloudflare Turnstile secret key (required to enable)
 *
 * If TURNSTILE_SECRET_KEY is absent the service is a no-op and all tokens pass,
 * so development works without Cloudflare credentials.
 *
 * Docs: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 */

import { createLogger } from "../utils/logger";
import { redisService } from "./RedisService";

const logger = createLogger("Turnstile");

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

// Cache successful verifications to avoid verifying the same token twice
// (e.g. socket reconnects within the same session).  Tokens expire in 5 min
// on Cloudflare's side, so we cache for 4 min.
const CACHE_TTL_SECONDS = 4 * 60;

interface TurnstileAPIResponse {
  success: boolean;
  challenge_ts?: string;
  hostname?: string;
  "error-codes"?: string[];
  action?: string;
  cdata?: string;
}

/**
 * Verify a Turnstile token.
 *
 * @param token    — The `cf-turnstile-response` token from the frontend widget.
 * @param remoteIp — Client IP to pass to Cloudflare for extra validation (optional).
 * @returns true if valid, false if invalid or verification failed.
 */
export async function verifyTurnstileToken(token: string, remoteIp?: string): Promise<boolean> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY;

  // If not configured, skip — allows dev/staging to run without Cloudflare keys
  if (!secretKey) return true;

  // Empty / obviously fake tokens
  if (!token || token.length < 10) {
    logger.warn("TURNSTILE_FAILED: empty or malformed token received", { remoteIp });
    return false;
  }

  // Cache hit — same token already verified in this window
  const cacheKey = `turnstile:${token.substring(0, 64)}`; // truncate to avoid huge keys
  const cached = await redisService.get<boolean>(cacheKey);
  if (cached === true) return true;
  if (cached === false) {
    logger.warn("TURNSTILE_FAILED: cached-invalid token reused", { remoteIp });
    return false;
  }

  try {
    const body: Record<string, string> = {
      secret: secretKey,
      response: token,
    };
    if (remoteIp) body.remoteip = remoteIp;

    const resp = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5_000),
    });

    if (!resp.ok) {
      logger.warn(`Turnstile siteverify returned HTTP ${resp.status} — allowing`, { remoteIp });
      return true; // fail open on Cloudflare outages
    }

    const data = (await resp.json()) as TurnstileAPIResponse;

    if (data.success) {
      // Cache the successful verification so reconnects don't pay the round-trip
      await redisService.set(cacheKey, true, CACHE_TTL_SECONDS);
      return true;
    }

    const errors = data["error-codes"] ?? [];
    logger.warn(`TURNSTILE_FAILED: Cloudflare rejected token`, {
      remoteIp,
      errors,
    });

    // Cache failure so the same token can't be replayed
    await redisService.set(cacheKey, false, CACHE_TTL_SECONDS);
    return false;
  } catch (error) {
    // Network error contacting Cloudflare — fail open so a Cloudflare outage
    // never blocks legitimate players
    logger.warn(`Turnstile verification network error — allowing`, {
      remoteIp,
      error: String(error),
    });
    return true;
  }
}
