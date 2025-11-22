import { Request, Response, NextFunction } from "express";
import { createLogger } from "../utils/logger";

const logger = createLogger("RateLimiter");

interface RateLimitStore {
  count: number;
  resetTime: number;
}

/**
 * In-memory rate limiting for production
 * For distributed systems, consider Redis-based rate limiting
 */
class RateLimiter {
  private store: Map<string, RateLimitStore> = new Map();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Clean up expired entries every minute
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 60 * 1000);
  }

  private cleanup(): void {
    const now = Date.now();
    let removed = 0;

    for (const [key, value] of this.store.entries()) {
      if (now > value.resetTime) {
        this.store.delete(key);
        removed++;
      }
    }

    if (removed > 0 && process.env.NODE_ENV === 'development') {
      logger.debug(`Cleaned up ${removed} expired rate limit entries`);
    }
  }

  check(key: string, limit: number, windowMs: number): { allowed: boolean; remaining: number; resetTime: number } {
    const now = Date.now();
    const entry = this.store.get(key);

    if (!entry || now > entry.resetTime) {
      // New window
      this.store.set(key, {
        count: 1,
        resetTime: now + windowMs,
      });

      return {
        allowed: true,
        remaining: limit - 1,
        resetTime: now + windowMs,
      };
    }

    if (entry.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        resetTime: entry.resetTime,
      };
    }

    entry.count++;
    return {
      allowed: true,
      remaining: limit - entry.count,
      resetTime: entry.resetTime,
    };
  }

  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.store.clear();
  }
}

const rateLimiter = new RateLimiter();

/**
 * Rate limiting middleware - Prevents API abuse
 *
 * Limits:
 * - 100 requests per minute per IP for API routes
 * - 500 requests per minute per IP for health/metrics (monitoring)
 *
 * For 1000 concurrent users:
 * - Avg 1 request/5s = 12 req/min per user
 * - 1000 users = 12,000 req/min total
 * - 100 req/min per IP allows ~8 users per IP (reasonable for shared networks)
 */
export function rateLimitMiddleware(options?: {
  windowMs?: number;
  max?: number;
  skipSuccessfulRequests?: boolean;
}) {
  const windowMs = options?.windowMs || 60 * 1000; // 1 minute
  const max = options?.max || 100; // 100 requests per window
  const skipSuccessfulRequests = options?.skipSuccessfulRequests || false;

  return (req: Request, res: Response, next: NextFunction) => {
    // Skip rate limiting for health checks in production
    if (req.path === '/health' && process.env.NODE_ENV === 'production') {
      return next();
    }

    // Get client identifier (IP address + user agent for better uniqueness)
    const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
                     req.socket.remoteAddress ||
                     'unknown';

    const userAgent = req.headers['user-agent'] || '';
    const key = `ratelimit:${clientIp}:${Buffer.from(userAgent).toString('base64').slice(0, 20)}`;

    const { allowed, remaining, resetTime } = rateLimiter.check(key, max, windowMs);

    // Set rate limit headers
    res.setHeader('X-RateLimit-Limit', max.toString());
    res.setHeader('X-RateLimit-Remaining', remaining.toString());
    res.setHeader('X-RateLimit-Reset', new Date(resetTime).toISOString());

    if (!allowed) {
      logger.warn(`Rate limit exceeded for ${clientIp} on ${req.method} ${req.path}`);

      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please try again later.',
          retryAfter: Math.ceil((resetTime - Date.now()) / 1000),
        },
      });
      return;
    }

    // If configured to skip successful requests, remove from count on success
    if (skipSuccessfulRequests) {
      const originalSend = res.send;
      res.send = function(data: any) {
        if (res.statusCode < 400) {
          const entry = rateLimiter['store'].get(key);
          if (entry && entry.count > 0) {
            entry.count--;
          }
        }
        return originalSend.call(this, data);
      };
    }

    next();
  };
}

/**
 * Aggressive rate limiting for expensive endpoints (AI games, matchmaking)
 * 20 requests per minute per IP
 */
export const strictRateLimitMiddleware = rateLimitMiddleware({
  windowMs: 60 * 1000,
  max: 20,
  skipSuccessfulRequests: true,
});

/**
 * Lenient rate limiting for health/metrics endpoints
 * 500 requests per minute per IP
 */
export const healthRateLimitMiddleware = rateLimitMiddleware({
  windowMs: 60 * 1000,
  max: 500,
  skipSuccessfulRequests: false,
});

// Graceful shutdown
process.on('SIGTERM', () => {
  rateLimiter.destroy();
});

process.on('SIGINT', () => {
  rateLimiter.destroy();
});
