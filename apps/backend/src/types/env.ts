/**
 * Cloudflare Workers Environment Bindings
 *
 * Defines all environment variables and bindings available to the Workers runtime.
 */
export interface CloudflareBindings {
  // D1 Database binding
  DB: D1Database;

  // KV namespace for rate limiting and caching
  KV: KVNamespace;

  // Cloudflare AI binding for tag categorization
  AI: Ai;

  // JWT secret for authentication
  JWT_SECRET: string;

  // Environment mode
  ENVIRONMENT: 'development' | 'production';
}
