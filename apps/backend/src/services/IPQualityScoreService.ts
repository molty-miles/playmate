/**
 * IPQualityScore (IPQS) integration.
 *
 * Checks an IP address against the IPQS fraud-detection API and returns a
 * risk assessment.  Results are cached in Redis (when available) or an
 * in-memory LRU-style map so we never call the API more than once per IP
 * per 15-minute window.
 *
 * Environment variables:
 *   IPQUALITYSCORE_API_KEY   — IPQS API key (required to enable)
 *   IPQS_FRAUD_THRESHOLD     — Fraud score that triggers a block (default: 85)
 *   IPQS_BLOCK_PROXIES       — Block known proxies/VPNs? (default: "true")
 *   IPQS_BLOCK_BOTS          — Block known bots? (default: "true")
 *
 * If IPQUALITYSCORE_API_KEY is absent the service is a no-op and all IPs pass.
 */

import { createLogger } from "../utils/logger";
import { redisService } from "./RedisService";

const logger = createLogger("IPQualityScore");

interface IPQSResponse {
  success: boolean;
  message?: string;
  fraud_score: number;
  country_code?: string;
  region?: string;
  city?: string;
  ISP?: string;
  ASN?: number;
  organization?: string;
  is_crawler?: boolean;
  timezone?: string;
  mobile?: boolean;
  host?: string;
  proxy: boolean;
  vpn: boolean;
  tor: boolean;
  active_vpn?: boolean;
  active_tor?: boolean;
  recent_abuse?: boolean;
  bot_status: boolean;
  connection_type?: string;
  abuse_velocity?: string;
  request_id?: string;
}

export interface IPCheckResult {
  allowed: boolean;
  fraudScore: number;
  flags: string[];  // human-readable list of what triggered the block / warning
  cached: boolean;
}

// In-memory fallback cache when Redis isn't available
interface CacheEntry {
  result: IPCheckResult;
  expiresAt: number;
}

const CACHE_TTL_SECONDS = 15 * 60; // 15 minutes
const MEM_CACHE_MAX = 5_000;
const memCache = new Map<string, CacheEntry>();

function getCacheKey(ip: string): string {
  return `ipqs:${ip}`;
}

async function getFromCache(ip: string): Promise<IPCheckResult | null> {
  const key = getCacheKey(ip);

  // Try Redis first
  const redisHit = await redisService.get<IPCheckResult>(key);
  if (redisHit) return { ...redisHit, cached: true };

  // Fallback to memory
  const memHit = memCache.get(ip);
  if (memHit && Date.now() < memHit.expiresAt) return { ...memHit.result, cached: true };

  return null;
}

async function writeToCache(ip: string, result: IPCheckResult): Promise<void> {
  const key = getCacheKey(ip);

  // Redis
  await redisService.set(key, result, CACHE_TTL_SECONDS);

  // Memory (LRU eviction when full)
  if (memCache.size >= MEM_CACHE_MAX) {
    const oldest = memCache.keys().next().value;
    if (oldest) memCache.delete(oldest);
  }
  memCache.set(ip, { result, expiresAt: Date.now() + CACHE_TTL_SECONDS * 1000 });
}

/**
 * Check a single IP address against IPQualityScore.
 *
 * Returns a cached result if available.  On API error returns a permissive
 * result (allowed: true) so a degraded IPQS never blocks legitimate traffic.
 */
export async function checkIP(ip: string): Promise<IPCheckResult> {
  const apiKey = process.env.IPQUALITYSCORE_API_KEY;
  if (!apiKey) {
    // Service not configured — pass everything through
    return { allowed: true, fraudScore: 0, flags: [], cached: false };
  }

  // Skip private / loopback IPs (development and internal health-checks)
  if (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    ip === "unknown"
  ) {
    return { allowed: true, fraudScore: 0, flags: ["private_ip"], cached: false };
  }

  // Cache hit
  const cached = await getFromCache(ip);
  if (cached) return cached;

  const fraudThreshold = parseInt(process.env.IPQS_FRAUD_THRESHOLD ?? "85", 10);
  const blockProxies = process.env.IPQS_BLOCK_PROXIES !== "false"; // default true
  const blockBots = process.env.IPQS_BLOCK_BOTS !== "false"; // default true

  try {
    const url = `https://ipqualityscore.com/api/json/ip/${encodeURIComponent(apiKey)}/${encodeURIComponent(ip)}?strictness=1&allow_public_access_points=true&fast=true&lighter_penalties=false`;

    const resp = await fetch(url, {
      signal: AbortSignal.timeout(3_000), // 3-second hard timeout
    });

    if (!resp.ok) {
      logger.warn(`IPQS API returned ${resp.status} for ${ip} — allowing`);
      return { allowed: true, fraudScore: 0, flags: ["api_error"], cached: false };
    }

    const data = (await resp.json()) as IPQSResponse;

    if (!data.success) {
      logger.warn(`IPQS API error: ${data.message} for ${ip} — allowing`);
      return { allowed: true, fraudScore: 0, flags: ["api_error"], cached: false };
    }

    const flags: string[] = [];
    let block = false;

    if (data.fraud_score >= fraudThreshold) {
      flags.push(`fraud_score:${data.fraud_score}`);
      block = true;
    }
    if (blockProxies && (data.proxy || data.vpn || data.tor)) {
      if (data.proxy) flags.push("proxy");
      if (data.vpn) flags.push("vpn");
      if (data.tor) flags.push("tor");
      block = true;
    }
    if (blockBots && data.bot_status) {
      flags.push("bot");
      block = true;
    }
    if (data.recent_abuse) flags.push("recent_abuse");

    const result: IPCheckResult = {
      allowed: !block,
      fraudScore: data.fraud_score,
      flags,
      cached: false,
    };

    await writeToCache(ip, result);

    if (!result.allowed) {
      logger.warn(`IP_BLOCKED: ${ip} — score=${data.fraud_score} flags=${flags.join(",")}`, {
        ip,
        fraudScore: data.fraud_score,
        flags,
        country: data.country_code,
        isp: data.ISP,
      });
    }

    return result;
  } catch (error) {
    // Timeout or network error — fail open
    logger.warn(`IPQS check failed for ${ip} (will allow):`, { error: String(error) });
    return { allowed: true, fraudScore: 0, flags: ["check_failed"], cached: false };
  }
}
