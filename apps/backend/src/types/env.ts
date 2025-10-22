/**
 * Cloudflare Workers Environment Bindings
 *
 * Defines all environment variables and bindings available to the Workers runtime.
 */
export interface CloudflareBindings {
  // D1 Database binding
  DB: D1Database

  // KV namespace for rate limiting and caching
  KV: KVNamespace

  // Cloudflare AI binding for tag categorization
  AI: Ai

  // JWT secret for authentication
  JWT_SECRET: string

  // Environment mode
  ENVIRONMENT: 'development' | 'production'

  // The Graph EAS GraphQL endpoint
  EAS_GRAPHQL_URL: string

  // EAS Schema IDs (one per attestation type)
  CLIP_SCHEMA_ID: string
  // Future: PIN_SCHEMA_ID, COLLECTION_SCHEMA_ID, etc.
}
