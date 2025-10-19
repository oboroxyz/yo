# Technical Design Document

## Overview

The Backend API Service is a serverless REST API built on Cloudflare Workers using the Hono framework and D1 database. This service provides the backend infrastructure for a decentralized bookmark management system that receives EAS (Ethereum Attestation Service) webhook events, enriches bookmark metadata asynchronously, manages user profiles with ENS resolution, and exposes endpoints for collections, trending content, and URL entry pages.

**Purpose**: This feature delivers a performant, globally distributed API for bookmark management to frontend applications (web app, browser extension, bookmarklet) and external blockchain services (EAS webhook provider).

**Users**: Frontend applications will consume REST endpoints for CRUD operations, while EAS webhook infrastructure will push attestation events for processing.

**Impact**: This introduces a new backend service (`apps/backend`) into the existing monorepo architecture, maintaining alignment with Cloudflare deployment strategy used by the web app while adding database persistence capabilities.

### Goals

- Provide REST API endpoints for bookmark management (CRUD, search, collections)
- Process EAS attestation webhooks and store bookmarks in D1 database
- Implement asynchronous metadata enrichment pipeline using Cloudflare Queues
- Support ENS resolution with caching for user profile management
- Enable URL entry pages aggregating bookmarks by normalized URL
- Maintain sub-100ms p95 latency for read operations globally

### Non-Goals

- Custom blockchain smart contract deployment (using existing EAS contracts)
- Real-time WebSocket connections for live updates
- Full-text search (relying on simple SQL LIKE queries initially)
- GraphQL API (REST only for MVP)
- Image hosting or media processing (storing URLs only)

## Architecture

### Existing Architecture Analysis

The yo! project is a Bun-based monorepo with three client applications (web/Next.js, extension/WXT, bookmarklet/vanilla) sharing a common library (`@yo-box/libs`). The web app is deployed to Cloudflare Workers via OpenNext adapter. This backend service extends the architecture by:

- **Current Patterns Preserved**: Cloudflare deployment, TypeScript strict mode, Bun workspace structure
- **Existing Domain Boundaries Respected**: Blockchain integration remains in client libs, backend focuses on data persistence
- **Integration Points Maintained**: Backend API will be consumed by existing frontend apps without modifications to shared libs
- **Technical Debt Addressed**: Centralizes data persistence (currently non-existent) and provides structured API layer

### High-Level Architecture

```mermaid
graph TB
    subgraph Clients
        Web[Web App Next.js]
        Ext[Browser Extension]
        BM[Bookmarklet]
    end

    subgraph "Cloudflare Edge"
        API[Hono API Worker]
        MW_Enrich[Metadata Enrichment Worker]
        MW_Tag[Tag Processing Worker]

        subgraph Storage
            D1[(D1 Database SQLite)]
            KV[(KV Store Rate Limits)]
            Queue[Cloudflare Queue]
        end
    end

    subgraph External
        EAS[EAS Webhook Provider]
        ENS_RPC[Ethereum RPC ENS]
        ExtURL[External URLs]
    end

    Web --> API
    Ext --> API
    BM --> API
    EAS --> API

    API --> D1
    API --> KV
    API --> Queue
    API --> ENS_RPC

    Queue --> MW_Enrich
    Queue --> MW_Tag

    MW_Enrich --> D1
    MW_Enrich --> ExtURL
    MW_Tag --> D1
```

### Technology Alignment

**Alignment with Existing Stack**:
- **Cloudflare Workers**: Consistent with web app deployment (OpenNext → Workers)
- **TypeScript Strict Mode**: Matches monorepo tsconfig settings (`strict: true`, `noUncheckedIndexedAccess: true`)
- **Bun Runtime**: Development environment consistent with root package manager
- **Zod Validation**: Already used in extension app (version 4.1.11)

**New Dependencies Introduced**:
- **Hono 4.10.1**: Lightweight web framework for Workers (added to `apps/backend/package.json`)
- **@hono/zod-validator**: Request validation middleware (to be added)
- **Drizzle ORM**: Type-safe D1 database access (recommended for schema management)

**Justification for Deviations**:
- Introducing database layer (D1) as backend-specific concern - frontends remain stateless
- Queue-based workers introduce async processing model not present in frontend apps

### Key Design Decisions

#### Decision 1: Hono Framework vs. Native Cloudflare Workers

**Context**: Need web framework for routing, middleware, and request handling on Cloudflare Workers.

**Alternatives**:
1. Native Cloudflare Workers (no framework)
2. Hono framework
3. itty-router (minimal router library)

**Selected Approach**: Hono Framework

Hono provides Express-like API with:
- Built-in middleware system (CORS, JWT auth, logging)
- Type-safe context and environment bindings
- Zero dependencies on Node.js APIs (edge-optimized)
- Native support for Cloudflare Workers bindings (D1, KV, Queues)

**Rationale**: Hono offers the best balance of developer experience and performance for Cloudflare Workers. It provides robust middleware support for authentication, CORS, and logging while maintaining minimal bundle size (~12KB) and native Workers compatibility. The Express-like API reduces onboarding time for team members familiar with Node.js backends.

**Trade-offs**:
- **Gain**: Middleware ecosystem, type safety, developer productivity
- **Sacrifice**: Slight performance overhead vs. raw Workers (~1-2ms per request), framework lock-in

#### Decision 2: Drizzle ORM vs. Raw SQL

**Context**: Need to interact with D1 SQLite database for schema management, migrations, and queries.

**Alternatives**:
1. Raw SQL with prepared statements
2. Drizzle ORM
3. Kysely query builder

**Selected Approach**: Drizzle ORM with raw SQL fallback

Drizzle provides:
- TypeScript-first schema definitions
- Type-safe query builder
- Automatic migration generation
- Zero runtime overhead (compile-time only)
- Native D1 adapter

Use raw SQL for complex queries (aggregations, window functions) where query builder syntax becomes unwieldy.

**Rationale**: Drizzle offers the best type safety without sacrificing performance. Unlike traditional ORMs, Drizzle is compile-time only and generates optimized SQL queries. The schema-as-code approach ensures database schema and TypeScript types stay synchronized, reducing runtime errors.

**Trade-offs**:
- **Gain**: Type safety, migration management, developer experience
- **Sacrifice**: Learning curve for Drizzle-specific syntax, potential for complex query fallback to raw SQL

#### Decision 3: Queue-Based Metadata Enrichment vs. Synchronous Processing

**Context**: Webhook responses must be fast (<200ms) but metadata fetching from external URLs can take seconds.

**Alternatives**:
1. Synchronous processing (webhook waits for metadata fetch)
2. Cloudflare Queues (async worker)
3. Durable Objects (stateful async processing)

**Selected Approach**: Cloudflare Queues with dedicated workers

Queues provide:
- Automatic retries with exponential backoff
- Batch processing (up to 10 messages at once)
- At-least-once delivery semantics
- Separate worker for metadata vs. tag processing

**Rationale**: Queues decouple webhook ingestion from slow external operations, ensuring fast responses to EAS infrastructure. The built-in retry mechanism handles transient failures (timeouts, rate limits) without custom retry logic. Batch processing improves throughput for high-volume periods.

**Trade-offs**:
- **Gain**: Fast webhook responses, automatic retries, horizontal scalability
- **Sacrifice**: Eventual consistency (metadata appears after delay), debugging complexity across workers

## System Flows

### Webhook to Database Flow

```mermaid
sequenceDiagram
    participant EAS as EAS Webhook
    participant API as Hono API Worker
    participant D1 as D1 Database
    participant Queue as Cloudflare Queue
    participant MW as Metadata Worker

    EAS->>API: POST /webhook/eas (attestation)
    API->>API: Validate signature
    API->>API: Normalize URL + generate hash
    API->>D1: Insert bookmark record
    API->>D1: Upsert URL entry (increment count)
    API->>D1: Upsert user profile (ENS resolution)
    API->>Queue: Enqueue metadata enrichment job
    API->>EAS: 201 Created {bookmarkId, urlHash}

    Queue->>MW: Deliver batch (max 10 jobs)
    MW->>MW: Fetch URL content (10s timeout)
    MW->>MW: Parse OG tags, meta, favicon
    MW->>D1: Insert bookmark_metadata
    MW->>Queue: Enqueue tag processing job
```

### Collection Creation and Forking Flow

```mermaid
sequenceDiagram
    participant User as Client App
    participant API as Hono API Worker
    participant Auth as Auth Middleware
    participant D1 as D1 Database

    User->>API: POST /api/collections (title, slug)
    API->>Auth: Verify JWT token
    Auth->>API: Extract user address
    API->>D1: Check slug uniqueness
    API->>D1: INSERT collection record
    API->>User: 201 Created {id, slug}

    Note over User,D1: Fork Collection Flow

    User->>API: POST /api/collections/:id/fork (title, slug)
    API->>Auth: Verify JWT token
    API->>D1: SELECT source collection (public=true)
    API->>D1: INSERT new collection record
    API->>D1: INSERT collection_bookmarks (copy all)
    API->>D1: INSERT collection_fork record
    API->>D1: UPDATE source fork_count += 1
    API->>User: 201 Created {id, slug}
```

## Requirements Traceability

| Requirement | Summary | Components | Interfaces | Flows |
|-------------|---------|------------|------------|-------|
| 1.1-1.7 | EAS Webhook Integration | WebhookHandler, BookmarkService, URLNormalization | POST /webhook/eas | Webhook to Database Flow |
| 2.1-2.8 | Metadata Enrichment | MetadataWorker, OGParser | Queue Consumer | Webhook to Database Flow |
| 3.1-3.7 | ENS Management | ENSService, UserProfileService | Auto-triggered | Webhook to Database Flow |
| 4.1-4.6 | URL Entry Pages | EntryService, BookmarkService | GET /api/entries/:hash | N/A (simple query) |
| 5.1-5.8 | Collections Management | CollectionService | POST/GET /api/collections | Collection Creation Flow |
| 6.1-6.5 | Trending Discovery | TrendingService | GET /api/trending | N/A (simple query) |
| 7.1-7.5 | Tag Processing | TagWorker, AI Service | Queue Consumer | Tag processing (extends Webhook flow) |
| 8.1-8.6 | Authentication | AuthMiddleware, JWTService | Middleware layer | N/A (middleware intercepts) |
| 9.1-9.6 | Rate Limiting | RateLimitMiddleware | Middleware layer | N/A (middleware intercepts) |
| 10.1-10.5 | Database Schema | Drizzle Schema, Migrations | D1 Database | N/A (infrastructure) |
| 11.1-11.6 | API Response Format | ErrorHandler, ResponseFormatter | All endpoints | N/A (cross-cutting) |
| 12.1-12.6 | Queue Processing | QueueHandler, RetryService | Queue consumers | All async flows |
| 13.1-13.6 | URL Normalization | URLNormalizationService | Utility layer | Webhook to Database Flow |
| 14.1-14.4 | Monitoring | LoggingMiddleware, HealthCheck | GET /health | N/A (observability) |
| 15.1-15.4 | CORS Support | CORSMiddleware | Middleware layer | N/A (middleware intercepts) |

## Components and Interfaces

### API Layer

#### Hono Application

**Responsibility & Boundaries**:
- **Primary Responsibility**: HTTP request routing, middleware composition, response handling
- **Domain Boundary**: Infrastructure layer - no business logic
- **Data Ownership**: Request/response lifecycle management
- **Transaction Boundary**: None (delegates to services)

**Dependencies**:
- **Inbound**: Client applications (web, extension, bookmarklet), EAS webhook infrastructure
- **Outbound**: Middleware components, route handlers, service layer
- **External**: Hono framework (4.10.1)

**External Dependencies Investigation**:
- **Hono 4.10.1**: Verified via official docs at hono.dev - supports Cloudflare Workers bindings (D1, KV, Queues) through `c.env` context
- **Key APIs**: `app.use()` for middleware, `app.route()` for sub-routing, `c.json()` for responses
- **Type Safety**: Generic `Hono<{ Bindings: CloudflareBindings }>` provides typed environment access
- **Version Compatibility**: 4.10.1 is stable with Cloudflare Workers runtime (verified via npm package)

**Contract Definition**:

```typescript
interface CloudflareBindings {
  DB: D1Database;
  QUEUE: Queue;
  KV: KVNamespace;
  AI: Ai;
  JWT_SECRET: string;
  ENVIRONMENT: 'development' | 'production';
}

type HonoApp = Hono<{ Bindings: CloudflareBindings }>;

// Main application setup
const app: HonoApp = new Hono();

// Global middleware
app.use('*', logger());
app.use('*', prettyJSON());
app.use('/api/*', cors(corsOptions));

// Route composition
app.route('/webhook', webhookRoutes);
app.route('/api/bookmarks', bookmarkRoutes);
app.route('/api/collections', collectionRoutes);
app.route('/api/entries', entryRoutes);
app.route('/api/trending', trendingRoutes);

// Health check
app.get('/health', healthCheckHandler);
```

**Preconditions**:
- Cloudflare bindings (DB, KV, QUEUE) must be configured in wrangler.jsonc
- JWT_SECRET environment variable must be set

**Postconditions**:
- All requests logged with method, path, status, duration
- All responses formatted as JSON with appropriate status codes
- CORS headers added to all `/api/*` responses

#### Authentication Middleware

**Responsibility & Boundaries**:
- **Primary Responsibility**: Verify JWT tokens or wallet signatures, extract user address
- **Domain Boundary**: Security layer - validates identity claims
- **Data Ownership**: Authentication state (user address) in request context
- **Transaction Boundary**: None (stateless validation)

**Dependencies**:
- **Inbound**: Protected API routes
- **Outbound**: Hono context (sets `userAddress`)
- **External**: Hono JWT middleware (@hono/jwt)

**External Dependencies Investigation**:
- **@hono/jwt**: Official Hono middleware from hono.dev/docs/middleware/builtin/jwt
- **Algorithms Supported**: HS256 (default), HS384, HS512, RS256, RS384, RS512, ES256, ES384, ES512
- **Environment Variable Access**: `c.env.JWT_SECRET` for dynamic secret retrieval (Cloudflare Workers compatible)
- **Token Extraction**: Supports Authorization header (`Bearer <token>`) and custom headers via `headerName` option

**Contract Definition**:

```typescript
import { jwt } from 'hono/jwt';
import { createMiddleware } from 'hono/factory';

// JWT verification middleware
const jwtMiddleware = jwt({
  alg: 'HS256',
  secret: (c) => c.env.JWT_SECRET // Dynamic secret from environment
});

// Custom auth middleware with fallback to X-User-Address
const authMiddleware = createMiddleware<{ Bindings: CloudflareBindings }>(async (c, next) => {
  const authHeader = c.req.header('Authorization');
  const userAddress = c.req.header('X-User-Address');

  let resolvedAddress: string;

  if (authHeader?.startsWith('Bearer ')) {
    // JWT token authentication
    const token = authHeader.split(' ')[1];
    const payload = await jwt({ secret: c.env.JWT_SECRET }).decode(token);
    resolvedAddress = payload.address as string;
  } else if (userAddress) {
    // Direct address authentication (for testing)
    resolvedAddress = userAddress;
  } else {
    throw new HTTPException(401, { message: 'Authentication required' });
  }

  // Validate Ethereum address format
  if (!/^0x[a-fA-F0-9]{40}$/.test(resolvedAddress)) {
    throw new HTTPException(400, { message: 'Invalid Ethereum address' });
  }

  c.set('userAddress', resolvedAddress);
  await next();
});
```

**Preconditions**:
- Request contains either `Authorization: Bearer <JWT>` header or `X-User-Address` header
- JWT_SECRET is configured in environment bindings

**Postconditions**:
- `c.get('userAddress')` returns validated Ethereum address
- Throws HTTPException 401 if authentication fails
- Throws HTTPException 400 if address format is invalid

**Invariants**:
- User address always matches regex `^0x[a-fA-F0-9]{40}$` after middleware execution

#### Rate Limit Middleware

**Responsibility & Boundaries**:
- **Primary Responsibility**: Enforce per-user request limits to prevent abuse
- **Domain Boundary**: Security/infrastructure layer
- **Data Ownership**: Request counts per user in KV store
- **Transaction Boundary**: None (reads/writes to KV are atomic)

**Dependencies**:
- **Inbound**: All API routes
- **Outbound**: Cloudflare KV namespace
- **External**: Cloudflare KV Workers Binding

**Contract Definition**:

```typescript
const rateLimitMiddleware = (requests = 100, windowMs = 15 * 60 * 1000) => {
  return createMiddleware<{ Bindings: CloudflareBindings }>(async (c, next) => {
    const userAddress = c.get('userAddress') as string;
    const key = `rate_limit:${userAddress}`;
    const now = Date.now();
    const windowStart = now - windowMs;

    // Get current request log from KV
    const requestLog = await c.env.KV.get(key, 'json') as number[] | null;
    const requests_made = requestLog || [];

    // Filter requests within current window
    const recentRequests = requests_made.filter(ts => ts > windowStart);

    if (recentRequests.length >= requests) {
      throw new HTTPException(429, { message: 'Rate limit exceeded' });
    }

    // Add current request
    recentRequests.push(now);

    // Store updated request log (TTL matches window)
    await c.env.KV.put(
      key,
      JSON.stringify(recentRequests),
      { expirationTtl: Math.ceil(windowMs / 1000) }
    );

    await next();
  });
};
```

**Preconditions**:
- User must be authenticated (`c.get('userAddress')` available)
- KV namespace must be bound to worker

**Postconditions**:
- Request count incremented in KV
- Throws HTTPException 429 if limit exceeded

### Service Layer

#### Bookmark Service

**Responsibility & Boundaries**:
- **Primary Responsibility**: Bookmark CRUD operations, URL normalization, EAS webhook processing
- **Domain Boundary**: Core bookmark domain
- **Data Ownership**: `bookmarks` table, `url_entries` table
- **Transaction Boundary**: Single bookmark creation (atomic with URL entry upsert)

**Dependencies**:
- **Inbound**: Webhook routes, bookmark API routes
- **Outbound**: D1 database, URL Normalization Service, Queue
- **External**: None (pure business logic)

**Contract Definition**:

```typescript
interface BookmarkService {
  // Create bookmark from EAS webhook
  createFromAttestation(
    attestationId: string,
    userAddress: string,
    url: string,
    comment: string,
    tags: string
  ): Promise<Result<{ bookmarkId: string; urlHash: string }, BookmarkError>>;

  // Get bookmarks for a user
  getUserBookmarks(
    userAddress: string,
    options: PaginationOptions
  ): Promise<Result<Bookmark[], BookmarkError>>;

  // Get bookmarks for a URL
  getURLBookmarks(
    urlHash: string,
    options: { sort: 'newest' | 'oldest' | 'popular'; limit: number; offset: number }
  ): Promise<Result<BookmarkWithUser[], BookmarkError>>;
}

type BookmarkError =
  | { type: 'DuplicateAttestation'; attestationId: string }
  | { type: 'InvalidURL'; url: string }
  | { type: 'DatabaseError'; message: string };

interface Bookmark {
  id: string;
  attestation_id: string;
  user_address: string;
  url: string;
  url_hash: string;
  comment: string | null;
  created_at: string;
}
```

**Preconditions**:
- `createFromAttestation`: attestationId must be unique, URL must be valid HTTP/HTTPS
- `getUserBookmarks`: userAddress must be valid Ethereum address
- `getURLBookmarks`: urlHash must be 16-character hex string

**Postconditions**:
- `createFromAttestation`: Bookmark inserted, URL entry created/updated, metadata enrichment job enqueued
- Queries return results sorted by created_at DESC unless specified otherwise

**Invariants**:
- URL hash always matches SHA-256(normalized URL) truncated to 16 chars
- Attestation IDs are unique across all bookmarks

#### Collection Service

**Responsibility & Boundaries**:
- **Primary Responsibility**: Collection CRUD, bookmark-to-collection linking, forking
- **Domain Boundary**: Collection management domain
- **Data Ownership**: `collections`, `collection_bookmarks`, `collection_forks` tables
- **Transaction Boundary**: Fork operation (multi-table insert) must be atomic

**Dependencies**:
- **Inbound**: Collection API routes
- **Outbound**: D1 database
- **External**: None

**Contract Definition**:

```typescript
interface CollectionService {
  // Create new collection
  createCollection(
    userAddress: string,
    data: CreateCollectionInput
  ): Promise<Result<{ id: string; slug: string }, CollectionError>>;

  // Add bookmark to collection
  addBookmark(
    collectionId: string,
    userAddress: string,
    data: AddBookmarkInput
  ): Promise<Result<void, CollectionError>>;

  // Fork public collection
  forkCollection(
    sourceCollectionId: string,
    userAddress: string,
    data: ForkCollectionInput
  ): Promise<Result<{ id: string; slug: string }, CollectionError>>;

  // Get collection with bookmarks
  getCollection(
    userSlug: string,
    collectionSlug: string
  ): Promise<Result<CollectionWithBookmarks, CollectionError>>;
}

interface CreateCollectionInput {
  title: string; // 1-100 chars
  description?: string; // max 500 chars
  slug: string; // lowercase alphanumeric + hyphens
  isPublic: boolean;
}

interface ForkCollectionInput {
  title?: string;
  slug: string;
}

type CollectionError =
  | { type: 'SlugExists'; slug: string }
  | { type: 'NotFound'; id: string }
  | { type: 'NotPublic'; id: string }
  | { type: 'Unauthorized'; userId: string };
```

**Preconditions**:
- `createCollection`: slug must be unique for user, title non-empty
- `forkCollection`: source collection must exist and be public
- `addBookmark`: user must own collection, bookmark must exist

**Postconditions**:
- `createCollection`: Collection inserted with generated UUID
- `forkCollection`: New collection created, all bookmarks copied, fork relationship recorded, source fork_count incremented
- `addBookmark`: Link created in collection_bookmarks, collection updated_at refreshed

**Invariants**:
- Slug is unique per user (composite unique constraint on user_address + slug)
- Fork graph is acyclic (enforced by foreign key constraints)

#### ENS Service

**Responsibility & Boundaries**:
- **Primary Responsibility**: Resolve Ethereum addresses to ENS names/avatars, cache resolutions
- **Domain Boundary**: User identity domain
- **Data Ownership**: `user_profiles`, `ens_history` tables
- **Transaction Boundary**: User profile creation (insert to both tables)

**Dependencies**:
- **Inbound**: Bookmark Service (on new user), ENS middleware
- **Outbound**: D1 database, Ethereum RPC (for ENS lookups)
- **External**: Viem library (for ENS resolution)

**External Dependencies Investigation**:
- **Viem 2.37.11**: Already used in `@yo-box/libs` - provides `getEnsName()` and `getEnsAvatar()` functions
- **ENS Resolution**: Uses Ethereum mainnet for ENS (not Base) - requires mainnet RPC endpoint
- **Rate Limits**: Public RPC endpoints typically limit to 10 req/sec - implement caching to avoid excessive calls
- **Assumptions**: ENS names are resolved on Ethereum mainnet; if mainnet is unavailable, profile creation continues without ENS data

**Contract Definition**:

```typescript
interface ENSService {
  // Get or create user profile with ENS resolution
  getOrCreateUserIdentity(address: string): Promise<UserIdentity>;

  // Refresh stale ENS data
  refreshUserENS(profile: UserIdentity): Promise<UserIdentity>;

  // Batch resolve multiple addresses (for efficient list queries)
  batchResolveUsers(addresses: string[]): Promise<Map<string, UserIdentity>>;
}

interface UserIdentity {
  user_address: string;
  ens_name: string | null;
  ens_avatar: string | null;
  ens_last_verified: Date | null;
  farcaster_username: string | null;
  farcaster_fid: number | null;
  avatar_url: string | null;
  bio: string | null;
  total_bookmarks: number;
  reputation_score: number;
  created_at: Date;
  updated_at: Date;
}
```

**Preconditions**:
- Ethereum mainnet RPC endpoint must be accessible
- Address must be valid Ethereum address (0x + 40 hex chars)

**Postconditions**:
- User profile created if not exists
- ENS resolution attempted (may be null if not registered)
- ENS history entry created if ENS name resolved
- If ENS is stale (>24h), refresh is triggered

**Invariants**:
- `user_address` is always primary key (immutable)
- `ens_name` can change over time (tracked in ens_history)
- ENS refresh frequency: every hour for reputation >1000, else every 24h

#### URL Normalization Service

**Responsibility & Boundaries**:
- **Primary Responsibility**: Normalize URLs to canonical form, generate consistent hashes
- **Domain Boundary**: Utility/infrastructure domain
- **Data Ownership**: None (stateless transformation)
- **Transaction Boundary**: None (pure function)

**Dependencies**:
- **Inbound**: Bookmark Service, Entry Service
- **Outbound**: None
- **External**: None (pure JavaScript)

**Contract Definition**:

```typescript
interface URLNormalizationService {
  // Normalize URL and generate hash
  normalizeURL(inputURL: string): {
    originalURL: string;
    normalizedURL: string;
    canonicalURL: string;
    urlHash: string;
  };

  // Find existing URL entry (handles variations)
  findExistingURLEntry(
    db: D1Database,
    normalizedURL: string
  ): Promise<URLEntry | null>;
}

// Normalization rules:
// 1. Lowercase hostname
// 2. Remove tracking parameters (utm_*, fbclid, gclid, etc.)
// 3. Sort remaining query parameters alphabetically
// 4. Remove trailing slash (except root /)
// 5. Apply domain-specific rules (Twitter, YouTube, GitHub)
// 6. Generate SHA-256 hash of normalized URL (truncated to 16 chars)
```

**Preconditions**:
- Input must be parseable URL (throws if invalid)

**Postconditions**:
- Normalized URL is deterministic (same URL always produces same result)
- URL hash is unique for semantically identical URLs
- Variations (http/https, www/no-www, trailing slash) produce same hash

**Invariants**:
- Hash length is always 16 hex characters
- Normalized URL is always lowercase hostname
- Query parameters always alphabetically sorted

### Worker Layer

#### Metadata Enrichment Worker

**Responsibility & Boundaries**:
- **Primary Responsibility**: Fetch external URLs, extract Open Graph tags and metadata
- **Domain Boundary**: Metadata enrichment domain
- **Data Ownership**: `bookmark_metadata` table
- **Transaction Boundary**: None (idempotent upsert)

**Dependencies**:
- **Inbound**: Cloudflare Queue (metadata enrichment jobs)
- **Outbound**: D1 database, external URLs (via fetch)
- **External**: None (native fetch API)

**Queue Contract**:

```typescript
interface MetadataEnrichmentJob {
  type: 'ENRICH_METADATA';
  bookmarkId: string;
  url: string;
  urlHash: string;
}

interface QueueBatch {
  queue: string;
  messages: MetadataEnrichmentJob[];
}

export default {
  async queue(batch: QueueBatch, env: CloudflareBindings): Promise<void> {
    for (const message of batch.messages) {
      await enrichMetadata(message, env);
    }
  }
};

async function enrichMetadata(job: MetadataEnrichmentJob, env: CloudflareBindings): Promise<void> {
  // Fetch URL with 10s timeout
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  const response = await fetch(job.url, { signal: controller.signal });
  clearTimeout(timeout);

  // Parse HTML and extract metadata
  const html = await response.text();
  const metadata = parseOpenGraph(html);

  // Store in D1
  await env.DB.prepare(`
    INSERT INTO bookmark_metadata (bookmark_id, url_hash, title, og_title, description, og_image, favicon, last_fetched_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (bookmark_id) DO UPDATE SET
      title = excluded.title,
      og_title = excluded.og_title,
      description = excluded.description,
      og_image = excluded.og_image,
      favicon = excluded.favicon,
      last_fetched_at = excluded.last_fetched_at
  `).bind(
    job.bookmarkId,
    job.urlHash,
    metadata.title,
    metadata.ogTitle,
    metadata.description,
    metadata.ogImage,
    metadata.favicon,
    new Date().toISOString()
  ).run();

  // Enqueue tag processing
  await env.QUEUE.send({
    type: 'PROCESS_TAGS',
    bookmarkId: job.bookmarkId,
    keywords: metadata.keywords
  });
}
```

**Preconditions**:
- Job contains valid bookmark ID and URL
- Bookmark record must exist in database

**Postconditions**:
- Metadata inserted or updated in database
- Tag processing job enqueued
- If URL fetch fails after 3 retries, job marked as failed in processing_queue

**Idempotency**: Multiple deliveries of same job produce same result (upsert operation)

**Recovery**: Cloudflare Queues automatically retry failed jobs with exponential backoff (max 3 attempts)

#### Tag Processing Worker

**Responsibility & Boundaries**:
- **Primary Responsibility**: Extract keywords, use AI for categorization, store tags
- **Domain Boundary**: Tag management domain
- **Data Ownership**: `tags`, `bookmark_tags` tables
- **Transaction Boundary**: Tag insertion (handles duplicates with ON CONFLICT)

**Dependencies**:
- **Inbound**: Cloudflare Queue (tag processing jobs)
- **Outbound**: D1 database, Cloudflare AI (Workers AI)
- **External**: Cloudflare AI binding

**External Dependencies Investigation**:
- **Cloudflare Workers AI**: Accessed via `c.env.AI` binding - supports text generation and classification models
- **Model**: `@cf/meta/llama-2-7b-chat-int8` (verified via Cloudflare docs) - suitable for text classification
- **Rate Limits**: Workers AI is metered but has generous free tier (10,000 neurons/day)
- **Assumptions**: AI categorization is best-effort; if AI fails, fallback to keyword extraction only

**Queue Contract**:

```typescript
interface TagProcessingJob {
  type: 'PROCESS_TAGS';
  bookmarkId: string;
  keywords: string[];
  userTags?: string[];
}

async function processTags(job: TagProcessingJob, env: CloudflareBindings): Promise<void> {
  // Use AI to categorize keywords
  const categories = await env.AI.run('@cf/meta/llama-2-7b-chat-int8', {
    prompt: `Categorize these tags into topics: ${job.keywords.join(', ')}`
  });

  // Store tags (user-provided + auto-extracted + AI-suggested)
  const allTags = [
    ...(job.userTags || []).map(t => ({ name: t, source: 'user' })),
    ...job.keywords.map(t => ({ name: t, source: 'auto' })),
    ...categories.tags.map(t => ({ name: t, source: 'social' }))
  ];

  for (const tag of allTags) {
    // Upsert tag (increment usage count if exists)
    const result = await env.DB.prepare(`
      INSERT INTO tags (name, category, usage_count)
      VALUES (?, ?, 1)
      ON CONFLICT (name) DO UPDATE SET usage_count = usage_count + 1
      RETURNING id
    `).bind(tag.name, tag.source).first();

    // Link tag to bookmark
    await env.DB.prepare(`
      INSERT INTO bookmark_tags (bookmark_id, tag_id, source)
      VALUES (?, ?, ?)
      ON CONFLICT DO NOTHING
    `).bind(job.bookmarkId, result.id, tag.source).run();
  }
}
```

## Data Models

### Physical Data Model (D1 SQLite)

```sql
-- Core bookmark data
CREATE TABLE bookmarks (
  id TEXT PRIMARY KEY,
  attestation_id TEXT UNIQUE NOT NULL,
  user_address TEXT NOT NULL,
  url TEXT NOT NULL,
  url_hash TEXT NOT NULL,
  canonical_url TEXT,
  comment TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_bookmarks_user ON bookmarks(user_address);
CREATE INDEX idx_bookmarks_url_hash ON bookmarks(url_hash);
CREATE INDEX idx_bookmarks_created ON bookmarks(created_at DESC);

-- URL entries (aggregated bookmark data per URL)
CREATE TABLE url_entries (
  id TEXT PRIMARY KEY,
  url TEXT UNIQUE NOT NULL,
  url_hash TEXT UNIQUE NOT NULL,
  normalized_url TEXT NOT NULL,
  total_bookmarks INTEGER DEFAULT 0,
  first_bookmarked_at TEXT,
  last_bookmarked_at TEXT,
  trending_score REAL DEFAULT 0.0
);

CREATE INDEX idx_url_entries_hash ON url_entries(url_hash);
CREATE INDEX idx_url_entries_trending ON url_entries(trending_score DESC);

-- User profiles
CREATE TABLE user_profiles (
  user_address TEXT PRIMARY KEY,
  ens_name TEXT,
  ens_avatar TEXT,
  ens_last_verified TEXT,
  farcaster_username TEXT,
  farcaster_fid INTEGER,
  avatar_url TEXT,
  bio TEXT,
  total_bookmarks INTEGER DEFAULT 0,
  reputation_score INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_user_profiles_ens ON user_profiles(ens_name);
CREATE INDEX idx_user_profiles_fc ON user_profiles(farcaster_username);

-- ENS history tracking
CREATE TABLE ens_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_address TEXT NOT NULL,
  ens_name TEXT NOT NULL,
  verified_at TEXT DEFAULT (datetime('now')),
  block_number INTEGER,
  event_type TEXT CHECK(event_type IN ('resolved', 'transferred', 'expired')),
  FOREIGN KEY (user_address) REFERENCES user_profiles(user_address)
);

CREATE INDEX idx_ens_history_address ON ens_history(user_address, verified_at DESC);

-- Collections
CREATE TABLE collections (
  id TEXT PRIMARY KEY,
  user_address TEXT NOT NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  cover_image TEXT,
  is_public INTEGER DEFAULT 1,
  is_featured INTEGER DEFAULT 0,
  view_count INTEGER DEFAULT 0,
  fork_count INTEGER DEFAULT 0,
  like_count INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_address) REFERENCES user_profiles(user_address),
  UNIQUE(user_address, slug)
);

CREATE INDEX idx_collections_public ON collections(is_public, updated_at DESC);
CREATE INDEX idx_collections_featured ON collections(is_featured, like_count DESC);

-- Collection bookmarks (many-to-many)
CREATE TABLE collection_bookmarks (
  collection_id TEXT,
  bookmark_id TEXT,
  note TEXT,
  position INTEGER,
  added_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (collection_id, bookmark_id),
  FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE,
  FOREIGN KEY (bookmark_id) REFERENCES bookmarks(id)
);

CREATE INDEX idx_collection_bookmarks_order ON collection_bookmarks(collection_id, position);

-- Collection forks
CREATE TABLE collection_forks (
  id TEXT PRIMARY KEY,
  source_collection_id TEXT,
  forked_collection_id TEXT,
  forked_by TEXT,
  forked_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (source_collection_id) REFERENCES collections(id),
  FOREIGN KEY (forked_collection_id) REFERENCES collections(id),
  FOREIGN KEY (forked_by) REFERENCES user_profiles(user_address)
);

-- Metadata storage
CREATE TABLE bookmark_metadata (
  bookmark_id TEXT PRIMARY KEY,
  url_hash TEXT,
  title TEXT,
  og_title TEXT,
  description TEXT,
  og_description TEXT,
  og_image TEXT,
  favicon TEXT,
  author TEXT,
  published_date TEXT,
  last_fetched_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (bookmark_id) REFERENCES bookmarks(id)
);

-- Tags
CREATE TABLE tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  category TEXT,
  usage_count INTEGER DEFAULT 0
);

CREATE TABLE bookmark_tags (
  bookmark_id TEXT,
  tag_id INTEGER,
  source TEXT CHECK(source IN ('user', 'auto', 'social')),
  confidence REAL DEFAULT 1.0,
  PRIMARY KEY (bookmark_id, tag_id),
  FOREIGN KEY (bookmark_id) REFERENCES bookmarks(id),
  FOREIGN KEY (tag_id) REFERENCES tags(id)
);

-- Processing queue
CREATE TABLE processing_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  attestation_id TEXT NOT NULL,
  job_type TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  payload TEXT, -- JSON
  attempts INTEGER DEFAULT 0,
  error TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  processed_at TEXT
);
```

**Schema Design Rationale**:
- **TEXT for IDs**: Using UUIDs as strings for cross-platform compatibility
- **TEXT for Timestamps**: ISO 8601 format (YYYY-MM-DDTHH:MM:SS.sssZ) for JSON serialization
- **Indexes on Filter Columns**: Created for user_address, url_hash, created_at (common WHERE clauses)
- **Foreign Keys with CASCADE**: Collections and collection_bookmarks use ON DELETE CASCADE
- **Check Constraints**: Enforce enum-like values (event_type, source)

### Data Contracts

**API Request/Response Schemas**:

```typescript
// Zod validation schemas for API endpoints
import { z } from 'zod';

export const CreateCollectionSchema = z.object({
  title: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  isPublic: z.boolean().default(true)
});

export const EASWebhookPayloadSchema = z.object({
  attestationId: z.string(),
  schema: z.string(),
  attester: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  recipient: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  data: z.object({
    url: z.string().url(),
    comment: z.string(),
    tags: z.string()
  }),
  timestamp: z.number()
});

export const PaginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
});
```

**Event Schemas** (Cloudflare Queue Messages):

```typescript
export type QueueMessage =
  | { type: 'ENRICH_METADATA'; bookmarkId: string; url: string; urlHash: string }
  | { type: 'PROCESS_TAGS'; bookmarkId: string; keywords: string[]; userTags?: string[] };
```

## Error Handling

### Error Strategy

The API follows a three-tier error handling approach:

1. **Validation Errors** (400): Caught by Zod middleware, return field-level error messages
2. **Business Logic Errors** (4xx): Domain-specific errors (DuplicateAttestation, SlugExists) mapped to HTTP status codes
3. **System Errors** (5xx): Unexpected failures logged and returned as generic error messages

### Error Categories and Responses

**User Errors (4xx)**:
- **400 Bad Request**: Invalid input detected by Zod validation
  - Response: `{ error: 'Validation failed', details: { field: 'message' } }`
- **401 Unauthorized**: Missing or invalid JWT token
  - Response: `{ error: 'Authentication required' }`
- **403 Forbidden**: User attempting to access another user's private resource
  - Response: `{ error: 'Forbidden', message: 'Access denied to private collection' }`
- **404 Not Found**: Resource does not exist
  - Response: `{ error: 'Not Found', message: 'Collection not found' }`
- **409 Conflict**: Duplicate resource (attestation ID, slug)
  - Response: `{ error: 'Conflict', message: 'Attestation already processed' }`
- **429 Too Many Requests**: Rate limit exceeded
  - Response: `{ error: 'Rate limit exceeded', retryAfter: 900 }`

**System Errors (5xx)**:
- **500 Internal Server Error**: Database failures, unexpected exceptions
  - Response: `{ error: 'Internal Server Error', message: 'An unexpected error occurred' }`
  - Logged: Full stack trace, request context, user address
- **503 Service Unavailable**: D1 database temporarily unavailable
  - Response: `{ error: 'Service Unavailable', message: 'Database temporarily unavailable' }`

**Business Logic Errors (422)**:
- **422 Unprocessable Entity**: Business rule violations (forking private collection, invalid state transition)
  - Response: `{ error: 'Unprocessable Entity', message: 'Cannot fork private collection' }`

### Monitoring

**Error Tracking**:
- All errors logged to console (visible in Cloudflare dashboard)
- HTTP 5xx errors trigger alerts (if monitoring configured)
- Error rate tracked per endpoint (via analytics)

**Logging Middleware**:
```typescript
app.use('*', async (c, next) => {
  const start = Date.now();
  await next();
  const duration = Date.now() - start;
  console.log(`${c.req.method} ${c.req.path} ${c.res.status} ${duration}ms`);
});
```

**Health Monitoring**:
- `GET /health` returns 200 OK with database connectivity check
- Response: `{ status: 'ok', timestamp: '2025-10-19T20:00:00.000Z', database: 'connected' }`

## Testing Strategy

### Unit Tests

1. **URL Normalization Service**: Test normalization rules (tracking param removal, domain-specific logic, hash generation)
2. **ENS Service**: Test ENS resolution with mocked RPC responses, cache hit/miss logic
3. **Authentication Middleware**: Test JWT verification, address validation, error cases (expired token, invalid format)
4. **Collection Service**: Test slug uniqueness, fork logic, access control

### Integration Tests

1. **Webhook to Database Flow**: POST /webhook/eas → verify bookmark in D1, URL entry created, queue message sent
2. **Metadata Enrichment Pipeline**: Enqueue job → verify worker fetches URL, stores metadata, enqueues tag job
3. **Collection Fork Flow**: POST /api/collections/:id/fork → verify new collection, copied bookmarks, fork relationship
4. **ENS Resolution on New User**: First bookmark from new address → verify user profile created, ENS resolved
5. **Rate Limiting**: Send 101 requests in 15 minutes → verify 101st returns 429

### E2E Tests

1. **Full Bookmark Creation Flow**: Client creates bookmark (via API) → webhook received → metadata enriched → tags processed → client queries bookmark with metadata
2. **Collection Discovery Flow**: User creates public collection → another user searches → forks collection → verifies bookmarks copied
3. **Trending URL Flow**: Multiple users bookmark same URL → verify URL entry aggregates count → appears in trending API

### Performance/Load Tests

1. **Webhook Throughput**: Send 1000 concurrent webhook requests → verify p95 < 200ms, no dropped requests
2. **Database Query Performance**: Query 10,000 bookmarks with pagination → verify p95 < 100ms for read operations
3. **Queue Processing**: Enqueue 10,000 metadata jobs → verify all processed within 5 minutes
4. **Concurrent Collection Forks**: 100 users fork same collection → verify no race conditions, all forks complete

## Security Considerations

### Threat Modeling

**Attack Vectors**:
1. **SQL Injection**: Mitigated by prepared statements (D1 parameterized queries)
2. **SSRF (Server-Side Request Forgery)**: Metadata enrichment fetches arbitrary URLs
   - Mitigation: Whitelist HTTP/HTTPS protocols only, reject file://, ftp://, data:// schemes
   - Timeout: 10-second timeout prevents hanging on slow endpoints
3. **Rate Limit Bypass**: Users creating multiple addresses to evade limits
   - Mitigation: Track rate limits by IP address in addition to user address (future enhancement)
4. **JWT Token Theft**: Stolen tokens used to impersonate users
   - Mitigation: Short token expiration (15 minutes), rotate secrets regularly
5. **Malicious Metadata**: Fetched content contains XSS payloads
   - Mitigation: Sanitize all metadata before storing (strip HTML tags), use Content-Security-Policy headers

### Authentication and Authorization

- **Authentication**: JWT tokens signed with HS256, secret stored in Cloudflare environment variable
- **Authorization**: Ownership checks on all write operations (user must own collection to modify)
- **Token Expiration**: Tokens expire after 15 minutes (configurable)
- **Signature Verification**: EAS webhooks verified using cryptographic signatures (prevents spoofing)

### Data Protection

- **Sensitive Data**: User addresses are public (blockchain is transparent), no PII stored
- **ENS Data**: Cached ENS names/avatars are public on Ethereum, no privacy concerns
- **Private Collections**: Access control enforced at API layer (is_public flag checked)
- **Encryption**: HTTPS enforced for all API endpoints (Cloudflare automatic)

## Performance & Scalability

### Target Metrics

- **Read Latency (p95)**: < 100ms globally (Cloudflare edge network)
- **Write Latency (p95)**: < 200ms (D1 write + queue enqueue)
- **Throughput**: 1000 req/sec per worker (horizontally scalable)
- **Database Size**: 10 GB per D1 database (Cloudflare limit)
- **Queue Throughput**: 10,000 jobs/hour per queue consumer

### Scaling Approaches

**Horizontal Scaling**:
- Cloudflare Workers automatically scale to handle traffic spikes
- Multiple D1 databases (per-region or per-tenant sharding if > 10 GB)
- Queue consumers can be scaled independently (configure multiple workers)

**Caching Strategies**:
- **ENS Cache**: Store ENS names in D1, refresh every 24 hours (reduces RPC calls)
- **KV Cache for Rate Limits**: In-memory request counts (faster than D1 queries)
- **Cloudflare CDN**: Cache public collection pages at edge (future enhancement)

**Optimization Techniques**:
- **Batch Queries**: Fetch multiple bookmarks in single query (avoid N+1 problem)
- **Index Optimization**: Indexes on filter columns (user_address, url_hash, created_at)
- **Lazy Metadata Fetching**: Return bookmarks immediately, fetch metadata asynchronously
- **Prepared Statements**: Reuse compiled SQL queries (D1 performance best practice)