/**
 * Rate Limit Middleware
 *
 * Implements sliding window rate limiting using Cloudflare KV storage.
 */

import { createMiddleware } from 'hono/factory';
import type { CloudflareBindings } from '../types/env';
import { formatError } from '../utils/response';

/**
 * Rate limit configuration
 */
interface RateLimitConfig {
  /** Maximum number of requests allowed */
  requests: number;
  /** Time window in milliseconds */
  windowMs: number;
}

/**
 * Default rate limit: 100 requests per 15 minutes
 */
const DEFAULT_CONFIG: RateLimitConfig = {
  requests: 100,
  windowMs: 15 * 60 * 1000, // 15 minutes
};

/**
 * Rate limiting middleware using KV storage
 *
 * Implements a sliding window algorithm that tracks requests per user
 * and enforces rate limits. Adds rate limit metadata to response headers.
 *
 * @param config - Rate limit configuration (defaults to 100 req/15min)
 */
export function rateLimitMiddleware(config: Partial<RateLimitConfig> = {}) {
  const { requests, windowMs } = { ...DEFAULT_CONFIG, ...config };

  return createMiddleware<{ Bindings: CloudflareBindings }>(async (c, next) => {
    const userAddress = c.get('userAddress') as string;

    // If no user address (not authenticated), skip rate limiting
    // Auth middleware will handle the 401 response
    if (!userAddress) {
      return await next();
    }

    const now = Date.now();
    const windowStart = now - windowMs;
    const key = `rate_limit:${userAddress}`;

    try {
      // Get existing request log from KV
      const logJson = await c.env.KV.get(key);
      let requestLog: number[] = logJson ? JSON.parse(logJson) : [];

      // Filter requests within current window (sliding window)
      const recentRequests = requestLog.filter((ts) => ts > windowStart);

      // Check if limit exceeded
      if (recentRequests.length >= requests) {
        // Calculate reset time (oldest request + window)
        const oldestRequest = Math.min(...recentRequests);
        const resetTime = oldestRequest + windowMs;
        const retryAfter = Math.ceil((resetTime - now) / 1000); // seconds

        // Add rate limit headers
        c.header('X-RateLimit-Limit', requests.toString());
        c.header('X-RateLimit-Remaining', '0');
        c.header('X-RateLimit-Reset', resetTime.toString());
        c.header('Retry-After', retryAfter.toString());

        return c.json(
          formatError('Too many requests. Please try again later.', 429),
          429
        );
      }

      // Add current request timestamp
      recentRequests.push(now);

      // Store updated request log with TTL matching window
      await c.env.KV.put(key, JSON.stringify(recentRequests), {
        expirationTtl: Math.ceil(windowMs / 1000),
      });

      // Add rate limit headers
      const remaining = requests - recentRequests.length;
      const resetTime = now + windowMs;

      c.header('X-RateLimit-Limit', requests.toString());
      c.header('X-RateLimit-Remaining', remaining.toString());
      c.header('X-RateLimit-Reset', resetTime.toString());

      await next();
    } catch (error) {
      // On KV failure, fail-open (allow request through)
      console.error('Rate limit KV error:', error);
      await next();
    }
  });
}
