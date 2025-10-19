# Implementation Plan

## Phase 1: Foundation and Infrastructure

- [x] 1. Set up backend application structure and configuration
- [x] 1.1 Initialize Hono application with Cloudflare Workers runtime
  - Create main application entry point with typed environment bindings
  - Configure Cloudflare Workers deployment settings
  - Set up TypeScript strict mode configuration matching monorepo standards
  - Add Hono framework and core dependencies
  - _Requirements: All requirements need foundational setup_

- [x] 1.2 Configure development and build tooling
  - Set up Bun build scripts for local development
  - Configure Wrangler for Cloudflare Workers deployment
  - Create environment variable templates for development and production
  - Set up hot reload for local development workflow
  - _Requirements: 10.1 (infrastructure initialization)_

- [x] 1.3 Implement database schema and migrations
  - Create D1 database schema with all required tables
  - Define indexes on frequently queried columns
  - Set up foreign key relationships with appropriate cascade behaviors
  - Create migration script for initial schema deployment
  - Implement Drizzle ORM schema definitions matching SQL schema
  - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_

- [x] 2. Build core middleware and request handling infrastructure
- [x] 2.1 Implement logging and monitoring middleware
  - Create request logging middleware tracking method, path, status, and response time
  - Build error logging handler with stack trace capture
  - Implement health check endpoint returning database connectivity status
  - Set up performance metrics tracking for requests
  - _Requirements: 14.1, 14.2, 14.3, 14.4_

- [x] 2.2 Implement CORS middleware for cross-origin support
  - Configure CORS middleware with allowed origins
  - Support browser extension origins (chrome-extension://* pattern)
  - Handle preflight OPTIONS requests correctly
  - Add required authentication headers to allowed headers list
  - _Requirements: 15.1, 15.2, 15.3, 15.4_

- [x] 2.3 Build error handling and response formatting system
  - Create standardized error response formatter
  - Implement HTTP status code mapping for different error types
  - Build validation error handler with field-level details
  - Create response wrapper for consistent JSON formatting with pagination metadata
  - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_

## Phase 2: Core Domain Services

- [x] 3. Implement URL normalization and hashing service
- [x] 3.1 Build URL normalization utilities
  - Create URL parser and validator for HTTP/HTTPS protocols
  - Implement tracking parameter removal logic (utm_*, fbclid, gclid)
  - Build domain-specific normalization rules for Twitter, YouTube, GitHub
  - Implement query parameter alphabetical sorting
  - Handle trailing slash normalization (preserve root path slash)
  - Handle fragment removal for URL consistency
  - _Requirements: 13.1, 13.2, 13.4, 13.5, 13.6_

- [x] 3.2 Implement URL hash generation and lookup
  - Create SHA-256 hashing function for normalized URLs
  - Implement truncation to 16-character hex format
  - Build URL equivalence checking function
  - Create async hash generation using Web Crypto API
  - _Requirements: 1.4, 13.3_

- [x] 4. Build bookmark management service
- [x] 4.1 Implement bookmark creation from EAS attestations
  - Create bookmark record insertion with attestation validation
  - Build duplicate attestation ID detection
  - Implement URL entry creation or update logic with bookmark counting
  - Create transaction handling for atomic bookmark and entry creation
  - _Requirements: 1.2, 1.4, 1.5, 1.7_

- [x] 4.2 Implement bookmark query and retrieval operations
  - Build user bookmark listing with pagination support
  - Create URL bookmark aggregation query with sorting options (newest, oldest, popular)
  - Implement bookmark detail retrieval by attestation ID
  - Build bookmark count aggregation via URL entries
  - _Requirements: 4.1, 4.2, 4.3, 4.6_

- [x] 5. Implement user profile and ENS resolution service
- [x] 5.1 Build ENS reverse resolution integration
  - Set up Ethereum mainnet RPC client configuration using viem
  - Implement ENS reverse resolution for addresses (getEnsName)
  - Create ENS avatar URL fetching (getEnsAvatar)
  - Build ENS data caching logic with 24-hour refresh interval
  - _Requirements: 3.1, 3.2, 3.4_

- [x] 5.2 Implement user profile management
  - Create user profile creation with ENS data
  - Build ENS history audit trail recording (resolved, transferred, expired events)
  - Implement ENS name change detection and update logic
  - Handle ENS resolution failures gracefully with address-only profiles
  - _Requirements: 3.3, 3.5, 3.6_

## Phase 3: REST API Endpoints

- [x] 6. Build EAS webhook integration endpoint
- [x] 6.1 Implement webhook signature verification
  - Create EAS webhook payload parsing and schema validation using Zod
  - Implement validation error handling with 400 response
  - Add webhook request logging for audit purposes
  - Note: Cryptographic signature validation can be added when EAS webhook secrets are available
  - _Requirements: 1.1, 1.6, 9.5_

- [x] 6.2 Implement webhook to bookmark creation flow
  - Build POST /webhook/eas endpoint handler
  - Extract attestation data from webhook payload
  - Create bookmark record with normalized URL
  - Auto-create user profile if not exists
  - Return 201 Created response with bookmark ID and URL hash
  - Handle duplicate attestation IDs with 409 response
  - Note: Background metadata enrichment and ENS resolution to be added in future tasks
  - _Requirements: 1.1, 1.2, 1.3, 1.5_

- [x] 7. Build bookmark API endpoints
- [x] 7.1 Implement bookmark listing endpoints
  - Create GET /api/bookmarks endpoint for user bookmark lists
  - Build pagination with limit and offset query parameters
  - Implement sorting by created_at timestamp
  - Include user profile data in bookmark responses
  - _Requirements: 4.1, 4.2, 4.6, 11.6_

- [x] 7.2 Implement URL entry endpoints
  - Create GET /api/entries/:hash endpoint for URL metadata
  - Build GET /api/entries/:hash/bookmarks for bookmark aggregation
  - Implement sorting options (newest, oldest, reputation)
  - Return 404 for non-existent URL entries
  - Aggregate bookmark count and user information
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

- [x] 8. Build collections management endpoints
- [x] 8.1 Implement collection creation and retrieval
  - Create POST /api/collections endpoint with input validation
  - Build slug uniqueness check returning 409 Conflict on duplicates
  - Implement GET /api/collections/:user/:slug for collection retrieval
  - Create collection metadata response with bookmark count
  - _Requirements: 5.1, 5.3, 5.4_

- [x] 8.2 Implement bookmark-to-collection linking
  - Create POST /api/collections/:id/bookmarks endpoint
  - Build link creation in collection_bookmarks table
  - Implement position management for bookmark ordering
  - Add optional note field support for bookmark annotations
  - _Requirements: 5.2_

- [x] 8.3 Implement collection access control and deletion
  - Build private collection access validation middleware
  - Implement owner and collaborator permission checks
  - Create DELETE /api/collections/:id endpoint
  - Handle cascade deletion of collection_bookmarks entries
  - _Requirements: 5.5, 5.6_

## Phase 4: Authentication and Security

- [x] 9. Implement authentication and authorization system
- [x] 9.1 Build JWT authentication middleware
  - Set up JWT token verification using Hono JWT middleware
  - Implement JWT secret configuration from environment variables
  - Create token payload parsing extracting user address
  - Build fallback X-User-Address header support for development
  - _Requirements: 7.1, 7.2_

- [x] 9.2 Implement authorization and ownership validation
  - Create Ethereum address format validation
  - Build resource ownership verification middleware
  - Implement 401 Unauthorized response for authentication failures
  - Create 403 Forbidden response for authorization failures
  - Validate user address matches resource owner for write operations
  - _Requirements: 7.3, 7.4, 7.5, 7.6_

- [x] 10. Build rate limiting and input validation
- [x] 10.1 Implement rate limiting middleware using KV storage
  - Create per-user request tracking in Cloudflare KV
  - Build sliding window algorithm (100 requests per 15 minutes)
  - Implement 429 Too Many Requests response when limit exceeded
  - Add rate limit metadata to response headers (remaining, reset time)
  - _Requirements: 8.1, 8.2_

- [x] 10.2 Implement input validation and sanitization
  - Create Zod validation schemas for all API endpoints
  - Build URL validation preventing SSRF attacks (HTTP/HTTPS only)
  - Implement input sanitization for SQL injection prevention
  - Reject dangerous URL schemes (file://, ftp://, data://)
  - Validate Ethereum addresses using regex pattern
  - _Requirements: 8.3, 8.4, 8.6_

## Phase 5: Background Processing (Single Worker Architecture)

- [ ] 11. Build metadata enrichment background processing
- [ ] 11.1 Implement background metadata enrichment using ctx.waitUntil()
  - Create metadata enrichment function triggered from webhook via ctx.waitUntil()
  - Use ExecutionContext.waitUntil() for non-blocking execution within same worker
  - Set fetch_status to 'pending' when bookmark is created
  - Update fetch_status to 'completed' or 'failed' after processing
  - _Requirements: 11.1, 11.2, 11.3_

- [ ] 11.2 Implement external URL fetching with safety controls
  - Create fetch wrapper with 10-second timeout using AbortController
  - Implement HTTP/HTTPS protocol whitelist validation
  - Build content size limit enforcement (5MB maximum)
  - Handle HTTP error responses (403, 404, 5xx) gracefully
  - Log fetch failures and partial metadata storage
  - _Requirements: 2.1, 2.6, 2.7, 2.8_

- [ ] 11.3 Build Open Graph and metadata parsing
  - Create HTML parser extracting Open Graph tags
  - Implement meta description and title extraction
  - Build favicon URL detection and validation
  - Parse author and published date metadata
  - Store extracted metadata in bookmark_metadata table with idempotent upsert
  - _Requirements: 2.2, 2.3_

- [ ] 11.4 Implement metadata storage and inline tag processing
  - Build bookmark_metadata upsert operation (idempotent, ON CONFLICT handling)
  - Update last_fetched_at timestamp and fetch_status='completed'
  - Call tag processing function inline within same execution context (not separate worker)
  - Handle errors by setting fetch_status='failed' and logging
  - _Requirements: 2.3, 2.4, 2.5_

- [ ] 12. Build inline tag processing function
- [ ] 12.1 Implement tag extraction and AI categorization function
  - Create keyword extraction from page metadata (called inline from metadata enrichment)
  - Build Cloudflare Workers AI integration for tag suggestions using @cf/meta/llama-2-7b-chat-int8
  - Implement best-effort fallback logic if AI categorization fails (non-fatal)
  - Distinguish tag sources (user-provided, auto-extracted, AI-suggested)
  - Generate confidence scores for AI-suggested tags
  - _Requirements: 6.1, 6.2, 6.3_

- [ ] 12.2 Implement tag storage and bookmark linking inline
  - Build tag upsert logic handling duplicates with ON CONFLICT
  - Increment tag usage_count for existing tags
  - Create bookmark_tags relationship records
  - Handle tag source tracking (user vs auto vs social)
  - Ensure idempotent tag processing (called from metadata enrichment context)
  - Handle tag processing failures gracefully (non-fatal, tags are nice-to-have)
  - _Requirements: 6.4, 6.5_

## Phase 6: Integration and End-to-End Flows

- [ ] 13. Integrate and test complete bookmark creation flow
- [ ] 13.1 Wire webhook to database to background processing pipeline
  - Connect webhook endpoint to bookmark service
  - Implement ctx.waitUntil() for metadata enrichment
  - Integrate user profile service with ENS resolution
  - Test complete flow from webhook to enriched bookmark
  - Verify background processing completes successfully
  - _Requirements: 1.1, 1.2, 1.3, 2.1, 3.1_

- [ ] 13.2 Implement URL entry aggregation integration
  - Connect bookmark creation to URL entry updates
  - Build bookmark count incrementing on new bookmarks
  - Test URL hash consistency across multiple bookmarks
  - _Requirements: 1.5, 4.5_

- [ ] 14. Integrate authentication across all protected endpoints
- [ ] 14.1 Apply authentication middleware to API routes
  - Protect all /api/collections write endpoints
  - Secure bookmark creation endpoints
  - Allow public read access to entries
  - Test JWT token validation across all endpoints
  - _Requirements: 7.1, 7.2, 7.4_

- [ ] 14.2 Implement rate limiting across all routes
  - Apply rate limit middleware globally to /api/* routes
  - Test rate limit enforcement with burst traffic
  - Verify KV storage updates for request tracking
  - Ensure rate limit reset after time window expires
  - _Requirements: 8.1, 8.2_

## Phase 7: Testing and Validation

- [ ] 15. Implement unit tests for core services
- [ ] 15.1 Test URL normalization service
  - Verify tracking parameter removal for all common parameters
  - Test domain-specific rules (Twitter, YouTube, GitHub)
  - Validate hash generation consistency
  - Test HTTP/HTTPS equivalence handling
  - Verify query parameter sorting
  - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6_

- [ ] 15.2 Test authentication and authorization logic
  - Verify JWT token verification with valid and invalid tokens
  - Test Ethereum address format validation
  - Validate ownership checks for resource access
  - Test 401 and 403 error responses
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

- [ ] 15.3 Test ENS service resolution logic
  - Mock RPC responses for ENS name resolution
  - Test ENS avatar URL fetching
  - Verify cache hit and miss scenarios
  - Test ENS refresh logic (24h and 1h intervals)
  - Validate fallback behavior when ENS fails
  - _Requirements: 3.1, 3.2, 3.4, 3.5, 3.6, 3.7_

- [ ] 16. Build integration tests for API endpoints
- [ ] 16.1 Test bookmark creation webhook flow
  - Send POST /webhook/eas with valid attestation
  - Verify bookmark record created in database
  - Check URL entry created and bookmark count incremented
  - Validate metadata enrichment triggered in background
  - Test duplicate attestation ID rejection
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.7_

- [ ] 16.2 Test collection management endpoints
  - Create collection via POST /api/collections
  - Test slug uniqueness constraint (409 Conflict)
  - Retrieve collection via GET /api/collections/:user/:slug
  - Add bookmarks to collection
  - Test collection deletion with cascade
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.6_

- [ ] 17. Implement end-to-end tests for complete workflows
- [ ] 17.1 Test complete bookmark lifecycle
  - Create bookmark via webhook
  - Wait for background metadata enrichment completion
  - Verify tag processing completion
  - Query bookmark with full metadata and tags
  - Test URL entry shows aggregated data
  - _Requirements: 1.1, 1.2, 2.1, 2.2, 2.3, 6.1, 6.2_

- [ ] 17.2 Test rate limiting enforcement
  - Send 100 requests within 15-minute window (should succeed)
  - Send 101st request (should return 429)
  - Wait for window expiration
  - Verify rate limit resets and requests succeed again
  - _Requirements: 8.1, 8.2_

- [ ] 18. Build performance and load tests
- [ ] 18.1 Test webhook throughput and latency
  - Send 1000 concurrent webhook requests
  - Measure p95 latency (target < 200ms)
  - Verify no dropped requests
  - Check database write performance
  - _Requirements: Performance target from design_

- [ ] 18.2 Test query performance with pagination
  - Create 10,000 bookmark records
  - Query bookmarks with pagination
  - Measure p95 latency (target < 100ms)
  - Verify index usage with EXPLAIN QUERY PLAN
  - _Requirements: Performance target from design_

- [ ] 18.3 Test background processing reliability
  - Create 1000 bookmarks via webhook
  - Verify all metadata fetches complete or fail gracefully
  - Check fetch_status field accuracy
  - Monitor error rates for failed fetches
  - _Requirements: 11.1, 11.2, 11.3_

## Phase 8: Documentation and Deployment Preparation

- [ ] 19. Create deployment and operations documentation
- [ ] 19.1 Document Cloudflare Workers deployment process
  - Create Wrangler configuration template
  - Document environment variable requirements
  - Write D1 database setup instructions
  - Document KV namespace binding setup
  - _Requirements: Infrastructure documentation_

- [ ] 19.2 Document API endpoints and usage
  - Create OpenAPI/Swagger specification
  - Document authentication requirements
  - Write example requests and responses
  - Document error codes and meanings
  - _Requirements: API documentation for consumers_

- [ ] 19.3 Create monitoring and observability setup guide
  - Document health check endpoint usage
  - Create alert configuration templates
  - Write error monitoring setup instructions
  - Document performance metrics collection
  - _Requirements: 14.1, 14.2, 14.3, 14.4_
