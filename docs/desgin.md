# Bookmark System Design with EAS Integration

## Overview

A decentralized bookmark management system that registers bookmarks on-chain via EAS (Ethereum Attestation Service), then enriches them with metadata through Cloudflare Workers and stores enhanced data in a database.

## Architecture Components

### 1. Frontend Applications
- **Browser Extension** (`apps/extension/`): Primary interface for capturing bookmarks
- **Web App** (`apps/web/`): Dashboard for managing and viewing bookmarks and Farcaster integration for social bookmark sharing

### 2. On-Chain Layer
- **EAS Schema**: Custom attestation schema for bookmark data
  ```
  Schema Fields:
  - url: string
  - comment: string
  - tags: string[] (comma-separated)
  ```

### 2.1 ENS Handling Strategy

**Key Principles:**
- **Address as Primary Key**: Always use Ethereum addresses as the immutable identifier
- **ENS as Display Metadata**: Store ENS names for UX but never as primary keys
- **Regular Refresh**: Periodically update ENS names to handle changes/transfers

**Implementation Approach:**
```typescript
// ENS Resolution Strategy
interface UserIdentity {
  address: string;        // Immutable primary key
  ens_name: string | null;       // Current ENS name (can change)
  ens_avatar: string | null;     // ENS avatar URL
  ens_last_verified: Date;       // Last time ENS was verified
  ens_history: ENSHistory[];     // Track ENS changes for audit
}

interface ENSHistory {
  ens_name: string;
  verified_at: Date;
  block_number: number;
}
```

**Handling ENS Changes:**
1. **Address Changes**: When ENS points to a new address, the old address keeps its bookmarks
2. **Name Transfers**: When ENS is transferred, update display name but maintain address-based ownership
3. **Name Expiry**: Gracefully handle expired ENS names by falling back to address display

### 2.2 URL Entry Pages
Each unique URL gets its own dedicated page showing all users who bookmarked it, similar to Hatena Bookmark's entry system.

**URL Structure**: `/e/[url-hash]`
- Example: `/e/abc123def` → points to `https://example.com/article`

### 3. Backend Services (Cloudflare Workers)

#### 3.1 Webhook Handler Worker
```typescript
// workers/webhook-handler
interface EASWebhookPayload {
  attestationId: string
  schema: string
  attester: string
  recipient: string
  data: {
    url: string
    title: string
    tags: string
  }
  timestamp: number
}
```

#### 3.2 Metadata Enrichment Worker
```typescript
// workers/metadata-enricher
interface MetadataEnrichmentJob {
  attestationId: string
  url: string
  initialTitle: string
  initialTags: string[]
}

interface EnrichedMetadata {
  title: string
  description: string
  ogImage: string
  ogTitle: string
  ogDescription: string
  favicon: string
  author: string
  publishedDate: string
  keywords: string[]
  canonicalUrl: string
}
```

#### 3.3 Tag Processing Worker
```typescript
// workers/tag-processor
interface TagProcessingJob {
  attestationId: string
  userTags: string[]
  extractedKeywords: string[]
  contentAnalysis: string
}

interface ProcessedTags {
  userTags: string[]
  autoTags: string[]
  categories: string[]
  confidence: number
}
```

### 4. Database Layer

** Cloudflare D1 **
- SQLite at the edge
- Integrated with Workers
- Cost-effective for medium scale

#### Database Schema

```sql
-- Core bookmark data
CREATE TABLE bookmarks (
  id TEXT PRIMARY KEY,
  attestation_id TEXT UNIQUE NOT NULL,
  user_address TEXT NOT NULL,
  url TEXT NOT NULL,
  url_hash TEXT NOT NULL, -- SHA256 hash of normalized URL for fast lookups
  canonical_url TEXT,
  comment TEXT, -- User's comment from EAS attestation
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_address (user_address),
  INDEX idx_url_hash (url_hash),
  INDEX idx_created_at (created_at)
);

-- URL entries (aggregated bookmark data per URL)
CREATE TABLE url_entries (
  id TEXT PRIMARY KEY,
  url TEXT UNIQUE NOT NULL,
  url_hash TEXT UNIQUE NOT NULL,
  normalized_url TEXT NOT NULL,
  total_bookmarks INTEGER DEFAULT 0,
  first_bookmarked_at TIMESTAMP,
  last_bookmarked_at TIMESTAMP,
  trending_score REAL DEFAULT 0,
  INDEX idx_url_hash (url_hash),
  INDEX idx_trending (trending_score DESC)
);

-- User profiles for bookmark pages
CREATE TABLE user_profiles (
  user_address TEXT PRIMARY KEY, -- Immutable Ethereum address
  ens_name TEXT, -- Current primary ENS name (can be null or change)
  ens_avatar TEXT, -- ENS avatar URL
  ens_last_verified TIMESTAMP, -- Last time ENS was verified
  farcaster_username TEXT,
  farcaster_fid INTEGER,
  avatar_url TEXT, -- Fallback avatar if no ENS avatar
  bio TEXT,
  total_bookmarks INTEGER DEFAULT 0,
  reputation_score INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ens_name (ens_name), -- For ENS lookups
  INDEX idx_farcaster_username (farcaster_username)
);

-- ENS name history tracking
CREATE TABLE ens_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_address TEXT NOT NULL,
  ens_name TEXT NOT NULL,
  verified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  block_number INTEGER,
  event_type TEXT CHECK(event_type IN ('resolved', 'transferred', 'expired')),
  FOREIGN KEY (user_address) REFERENCES user_profiles(user_address),
  INDEX idx_address_time (user_address, verified_at DESC),
  INDEX idx_ens_time (ens_name, verified_at DESC)
);

-- Bookmark Collections (separate from tags, for curated lists)
CREATE TABLE collections (
  id TEXT PRIMARY KEY,
  user_address TEXT NOT NULL,
  slug TEXT NOT NULL, -- URL-friendly name
  title TEXT NOT NULL,
  description TEXT,
  cover_image TEXT,
  is_public BOOLEAN DEFAULT true,
  is_featured BOOLEAN DEFAULT false,
  view_count INTEGER DEFAULT 0,
  fork_count INTEGER DEFAULT 0,
  like_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_address) REFERENCES user_profiles(user_address),
  UNIQUE(user_address, slug),
  INDEX idx_public_collections (is_public, updated_at DESC),
  INDEX idx_featured (is_featured, like_count DESC)
);

-- Many-to-many relationship between collections and bookmarks
CREATE TABLE collection_bookmarks (
  collection_id TEXT,
  bookmark_id TEXT,
  note TEXT, -- Optional note specific to this bookmark in this collection
  position INTEGER, -- Order within the collection
  added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (collection_id, bookmark_id),
  FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE,
  FOREIGN KEY (bookmark_id) REFERENCES bookmarks(id),
  INDEX idx_collection_order (collection_id, position)
);

-- Collection collaborators for shared collections
CREATE TABLE collection_collaborators (
  collection_id TEXT,
  user_address TEXT,
  role TEXT CHECK(role IN ('viewer', 'contributor', 'admin')),
  invited_by TEXT,
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (collection_id, user_address),
  FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE,
  FOREIGN KEY (user_address) REFERENCES user_profiles(user_address),
  FOREIGN KEY (invited_by) REFERENCES user_profiles(user_address)
);

-- Collection follows/subscriptions
CREATE TABLE collection_follows (
  collection_id TEXT,
  user_address TEXT,
  followed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (collection_id, user_address),
  FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE,
  FOREIGN KEY (user_address) REFERENCES user_profiles(user_address)
);

-- Collection forks (cloned collections)
CREATE TABLE collection_forks (
  id TEXT PRIMARY KEY,
  source_collection_id TEXT,
  forked_collection_id TEXT,
  forked_by TEXT,
  forked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (source_collection_id) REFERENCES collections(id),
  FOREIGN KEY (forked_collection_id) REFERENCES collections(id),
  FOREIGN KEY (forked_by) REFERENCES user_profiles(user_address)
);

-- Metadata storage
CREATE TABLE bookmark_metadata (
  bookmark_id TEXT PRIMARY KEY,
  title TEXT,
  og_title TEXT,
  description TEXT,
  og_description TEXT,
  og_image TEXT,
  favicon TEXT,
  author TEXT,
  published_date TIMESTAMP,
  last_fetched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (bookmark_id) REFERENCES bookmarks(id)
);

-- Tags with many-to-many relationship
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
  payload JSON,
  attempts INTEGER DEFAULT 0,
  error TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  processed_at TIMESTAMP
);
```

## Data Flow

### 1. Bookmark Creation Flow
```mermaid
sequenceDiagram
    participant User
    participant Extension
    participant EAS
    participant Webhook
    participant Queue
    participant Workers
    participant DB

    User->>Extension: Save bookmark
    Extension->>EAS: Create attestation
    EAS->>Webhook: Trigger webhook
    Webhook->>DB: Store initial record
    Webhook->>Queue: Enqueue enrichment jobs
    Queue->>Workers: Process metadata
    Workers->>DB: Update enriched data
```

### 2. Metadata Enrichment Pipeline

```typescript
// Step 1: Receive EAS webhook
export async function handleEASWebhook(request: Request, env: Env) {
  const payload = await request.json() as EASWebhookPayload;

  // Store initial bookmark
  await env.DB.prepare(`
    INSERT INTO bookmarks (id, attestation_id, user_address, url)
    VALUES (?, ?, ?, ?)
  `).bind(
    generateId(),
    payload.attestationId,
    payload.attester,
    payload.data.url
  ).run();

  // Queue enrichment job
  await env.QUEUE.send({
    type: 'ENRICH_METADATA',
    attestationId: payload.attestationId,
    url: payload.data.url
  });
}

// Step 2: Fetch and parse metadata
export async function enrichMetadata(job: MetadataEnrichmentJob, env: Env) {
  const response = await fetch(job.url);
  const html = await response.text();

  // Parse OGP tags
  const metadata = parseOpenGraph(html);

  // Extract additional metadata
  const enriched = {
    ...metadata,
    favicon: extractFavicon(html),
    keywords: extractKeywords(html),
    author: extractAuthor(html)
  };

  // Store enriched data
  await storeMetadata(env.DB, job.attestationId, enriched);

  // Queue tag processing
  await env.QUEUE.send({
    type: 'PROCESS_TAGS',
    attestationId: job.attestationId,
    keywords: enriched.keywords
  });
}

// Step 3: Process and categorize tags
export async function processTags(job: TagProcessingJob, env: Env) {
  // AI-based categorization (using Workers AI)
  const categories = await env.AI.run('@cf/meta/llama-2-7b-chat-int8', {
    prompt: `Categorize these tags: ${job.extractedKeywords.join(', ')}`
  });

  // Store processed tags
  for (const tag of job.userTags) {
    await upsertTag(env.DB, tag, 'user');
  }

  for (const tag of job.extractedKeywords) {
    await upsertTag(env.DB, tag, 'auto');
  }
}
```

## API Endpoints with Hono Framework

### Main Worker Setup

```typescript
// workers/api/src/index.ts
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { prettyJSON } from 'hono/pretty-json';
import { authMiddleware } from './middleware/auth';
import { ensMiddleware } from './middleware/ens';
import { bookmarkRoutes } from './routes/bookmarks';
import { collectionRoutes } from './routes/collections';
import { entryRoutes } from './routes/entries';
import { userRoutes } from './routes/users';
import { webhookRoutes } from './routes/webhooks';

type Bindings = {
  DB: D1Database;
  QUEUE: Queue;
  AI: Ai;
  KV: KVNamespace;
};

const app = new Hono<{ Bindings: Bindings }>();

// Global middleware
app.use('*', logger());
app.use('*', prettyJSON());
app.use('/api/*', cors({
  origin: ['https://your-domain.com', 'chrome-extension://*'],
  allowHeaders: ['Content-Type', 'Authorization', 'X-User-Address'],
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
}));

// Public routes
app.route('/webhook', webhookRoutes);
app.route('/api/entries', entryRoutes);
app.route('/api/trending', entryRoutes);

// Protected routes (require authentication)
app.use('/api/bookmarks/*', authMiddleware);
app.use('/api/collections/*', authMiddleware);
app.use('/api/user/*', authMiddleware);

// Apply ENS resolution middleware to user-related endpoints
app.use('/api/user/*', ensMiddleware);
app.use('/api/collections/*', ensMiddleware);

// Route handlers
app.route('/api/bookmarks', bookmarkRoutes);
app.route('/api/collections', collectionRoutes);
app.route('/api/user', userRoutes);

// Health check
app.get('/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 handler
app.notFound((c) => {
  return c.json({ error: 'Not Found' }, 404);
});

// Error handler
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: 'Internal Server Error', message: err.message }, 500);
});

export default app;
```

### Hono Middleware

```typescript
// workers/api/src/middleware/auth.ts
import { createMiddleware } from 'hono/factory';
import { HTTPException } from 'hono/http-exception';
import { verify } from 'hono/jwt';

export const authMiddleware = createMiddleware(async (c, next) => {
  const authHeader = c.req.header('Authorization');
  const userAddress = c.req.header('X-User-Address');

  if (!authHeader && !userAddress) {
    throw new HTTPException(401, { message: 'Authentication required' });
  }

  let resolvedAddress: string;

  if (authHeader?.startsWith('Bearer ')) {
    // JWT token authentication
    const token = authHeader.split(' ')[1];
    try {
      const payload = await verify(token, c.env.JWT_SECRET);
      resolvedAddress = payload.address as string;
    } catch (error) {
      throw new HTTPException(401, { message: 'Invalid token' });
    }
  } else if (userAddress) {
    // Direct address authentication (for testing/internal use)
    resolvedAddress = userAddress;
  } else {
    throw new HTTPException(401, { message: 'Invalid authentication method' });
  }

  // Validate Ethereum address format
  if (!/^0x[a-fA-F0-9]{40}$/.test(resolvedAddress)) {
    throw new HTTPException(400, { message: 'Invalid Ethereum address' });
  }

  // Store in context for use in route handlers
  c.set('userAddress', resolvedAddress);
  await next();
});

// workers/api/src/middleware/ens.ts
import { createMiddleware } from 'hono/factory';
import { ENSService } from '../services/ens';

export const ensMiddleware = createMiddleware(async (c, next) => {
  const userAddress = c.get('userAddress') as string;

  if (userAddress) {
    const ensService = new ENSService(c.env);
    try {
      const userIdentity = await ensService.getOrCreateUserIdentity(userAddress);
      c.set('userIdentity', userIdentity);
    } catch (error) {
      console.error('ENS resolution failed:', error);
      // Continue without ENS data
      c.set('userIdentity', { user_address: userAddress });
    }
  }

  await next();
});

// workers/api/src/middleware/rateLimit.ts
import { createMiddleware } from 'hono/factory';
import { HTTPException } from 'hono/http-exception';

export const rateLimitMiddleware = (requests = 100, windowMs = 15 * 60 * 1000) => {
  return createMiddleware(async (c, next) => {
    const userAddress = c.get('userAddress') as string;
    const key = `rate_limit:${userAddress}`;
    const now = Date.now();
    const windowStart = now - windowMs;

    // Get current request count from KV
    const requestLog = await c.env.KV.get(key);
    const requests_made = requestLog ? JSON.parse(requestLog) : [];

    // Filter requests within current window
    const recentRequests = requests_made.filter((timestamp: number) => timestamp > windowStart);

    if (recentRequests.length >= requests) {
      throw new HTTPException(429, { message: 'Rate limit exceeded' });
    }

    // Add current request
    recentRequests.push(now);

    // Store updated request log
    await c.env.KV.put(key, JSON.stringify(recentRequests), { expirationTtl: Math.ceil(windowMs / 1000) });

    await next();
  });
};
```

### Route Handlers

```typescript
// workers/api/src/routes/webhooks.ts
import { Hono } from 'hono';
import { EASWebhookPayload } from '../types';
import { ENSService } from '../services/ens';

const webhooks = new Hono();

webhooks.post('/eas', async (c) => {
  const payload = await c.req.json<EASWebhookPayload>();
  const ensService = new ENSService(c.env);

  // Resolve attester address
  const userIdentity = await ensService.resolveAddress(payload.attester);

  // Store bookmark
  const bookmarkId = crypto.randomUUID();
  await c.env.DB.prepare(`
    INSERT INTO bookmarks (id, attestation_id, user_address, url, comment, url_hash)
    VALUES (?, ?, ?, ?, ?, ?)
  `).bind(
    bookmarkId,
    payload.attestationId,
    userIdentity.user_address,
    payload.data.url,
    payload.data.comment,
    crypto.createHash('sha256').update(payload.data.url).digest('hex')
  ).run();

  // Queue metadata enrichment
  await c.env.QUEUE.send({
    type: 'ENRICH_METADATA',
    bookmarkId,
    url: payload.data.url
  });

  return c.json({ success: true, bookmarkId });
});

export { webhooks as webhookRoutes };

// workers/api/src/routes/collections.ts
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';

const collections = new Hono();

// Validation schemas
const createCollectionSchema = z.object({
  title: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  isPublic: z.boolean().default(true)
});

const addBookmarkSchema = z.object({
  bookmarkId: z.string().uuid(),
  note: z.string().max(280).optional(),
  position: z.number().int().min(0).optional()
});

// Create collection
collections.post('/',
  zValidator('json', createCollectionSchema),
  async (c) => {
    const { title, description, slug, isPublic } = c.req.valid('json');
    const userAddress = c.get('userAddress') as string;

    const collectionId = crypto.randomUUID();

    try {
      await c.env.DB.prepare(`
        INSERT INTO collections (id, user_address, slug, title, description, is_public)
        VALUES (?, ?, ?, ?, ?, ?)
      `).bind(collectionId, userAddress, slug, title, description, isPublic).run();

      return c.json({ id: collectionId, slug }, 201);
    } catch (error) {
      if (error.message.includes('UNIQUE constraint')) {
        return c.json({ error: 'Collection slug already exists' }, 409);
      }
      throw error;
    }
  }
);

// Get collection
collections.get('/:user/:slug', async (c) => {
  const { user, slug } = c.req.param();

  const collection = await c.env.DB.prepare(`
    SELECT
      c.*,
      up.ens_name,
      up.farcaster_username,
      up.avatar_url,
      COUNT(DISTINCT cf.user_address) as follower_count
    FROM collections c
    LEFT JOIN user_profiles up ON up.user_address = c.user_address
    LEFT JOIN collection_follows cf ON cf.collection_id = c.id
    WHERE c.user_address = ? AND c.slug = ? AND c.is_public = true
    GROUP BY c.id
  `).bind(user, slug).first();

  if (!collection) {
    return c.json({ error: 'Collection not found' }, 404);
  }

  // Get bookmarks
  const bookmarks = await c.env.DB.prepare(`
    SELECT
      b.*,
      cb.note,
      cb.position,
      bm.title,
      bm.og_title,
      bm.description,
      bm.og_image
    FROM collection_bookmarks cb
    JOIN bookmarks b ON b.id = cb.bookmark_id
    LEFT JOIN bookmark_metadata bm ON bm.bookmark_id = b.id
    WHERE cb.collection_id = ?
    ORDER BY cb.position ASC, cb.added_at DESC
  `).bind(collection.id).all();

  return c.json({
    collection,
    bookmarks: bookmarks.results
  });
});

// Add bookmark to collection
collections.post('/:id/bookmarks',
  zValidator('json', addBookmarkSchema),
  async (c) => {
    const { id } = c.req.param();
    const { bookmarkId, note, position } = c.req.valid('json');
    const userAddress = c.get('userAddress') as string;

    // Verify ownership
    const collection = await c.env.DB.prepare(`
      SELECT id FROM collections WHERE id = ? AND user_address = ?
    `).bind(id, userAddress).first();

    if (!collection) {
      return c.json({ error: 'Collection not found or unauthorized' }, 403);
    }

    await c.env.DB.prepare(`
      INSERT INTO collection_bookmarks (collection_id, bookmark_id, note, position)
      VALUES (?, ?, ?, ?)
      ON CONFLICT (collection_id, bookmark_id) DO UPDATE SET
        note = excluded.note,
        position = excluded.position
    `).bind(id, bookmarkId, note, position).run();

    // Update collection timestamp
    await c.env.DB.prepare(`
      UPDATE collections SET updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).bind(id).run();

    return c.json({ success: true });
  }
);

// Fork collection
collections.post('/:id/fork',
  zValidator('json', z.object({
    title: z.string().min(1).max(100).optional(),
    slug: z.string().regex(/^[a-z0-9-]+$/)
  })),
  async (c) => {
    const { id } = c.req.param();
    const { title, slug } = c.req.valid('json');
    const userAddress = c.get('userAddress') as string;

    // Get source collection
    const sourceCollection = await c.env.DB.prepare(`
      SELECT * FROM collections WHERE id = ? AND is_public = true
    `).bind(id).first();

    if (!sourceCollection) {
      return c.json({ error: 'Collection not found or not public' }, 404);
    }

    const newCollectionId = crypto.randomUUID();

    // Create forked collection
    await c.env.DB.prepare(`
      INSERT INTO collections (
        id, user_address, slug, title, description, cover_image, is_public
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(
      newCollectionId,
      userAddress,
      slug,
      title || `${sourceCollection.title} (Fork)`,
      sourceCollection.description,
      sourceCollection.cover_image,
      true
    ).run();

    // Copy bookmarks
    await c.env.DB.prepare(`
      INSERT INTO collection_bookmarks (collection_id, bookmark_id, note, position)
      SELECT ?, bookmark_id, note, position
      FROM collection_bookmarks
      WHERE collection_id = ?
    `).bind(newCollectionId, id).run();

    // Record fork relationship
    await c.env.DB.prepare(`
      INSERT INTO collection_forks (id, source_collection_id, forked_collection_id, forked_by)
      VALUES (?, ?, ?, ?)
    `).bind(crypto.randomUUID(), id, newCollectionId, userAddress).run();

    // Increment fork count
    await c.env.DB.prepare(`
      UPDATE collections SET fork_count = fork_count + 1 WHERE id = ?
    `).bind(id).run();

    return c.json({ id: newCollectionId, slug }, 201);
  }
);

export { collections as collectionRoutes };
```

### Entry Routes (Hono)

```typescript
// workers/api/src/routes/entries.ts
import { Hono } from 'hono';

const entries = new Hono();

// Get entry page data for a specific URL
entries.get('/:hash', async (c) => {
  const { hash } = c.req.param();

  const entry = await c.env.DB.prepare(`
    SELECT
      ue.*,
      bm.title,
      bm.og_title,
      bm.description,
      bm.og_image
    FROM url_entries ue
    LEFT JOIN bookmark_metadata bm ON bm.url_hash = ue.url_hash
    WHERE ue.url_hash = ?
  `).bind(hash).first();

  if (!entry) {
    return c.json({ error: 'Entry not found' }, 404);
  }

  return c.json(entry);
});

// Get bookmarks for a URL
entries.get('/:hash/bookmarks', async (c) => {
  const { hash } = c.req.param();
  const limit = parseInt(c.req.query('limit') || '20');
  const offset = parseInt(c.req.query('offset') || '0');
  const sortBy = c.req.query('sort') || 'newest';

  let orderClause = 'b.created_at DESC';
  if (sortBy === 'oldest') orderClause = 'b.created_at ASC';
  if (sortBy === 'popular') orderClause = 'up.reputation_score DESC, b.created_at DESC';

  const bookmarks = await c.env.DB.prepare(`
    SELECT
      b.id,
      b.user_address,
      b.comment,
      b.created_at,
      up.ens_name,
      up.farcaster_username,
      up.avatar_url,
      up.reputation_score,
      GROUP_CONCAT(t.name) as tags
    FROM bookmarks b
    LEFT JOIN user_profiles up ON up.user_address = b.user_address
    LEFT JOIN bookmark_tags bt ON bt.bookmark_id = b.id
    LEFT JOIN tags t ON t.id = bt.tag_id
    WHERE b.url_hash = ?
    GROUP BY b.id
    ORDER BY ${orderClause}
    LIMIT ? OFFSET ?
  `).bind(hash, limit, offset).all();

  return c.json({
    bookmarks: bookmarks.results,
    hasMore: bookmarks.results?.length === limit
  });
});

// Get trending entries
entries.get('/trending', async (c) => {
  const timeRange = c.req.query('range') || '24h';
  const limit = parseInt(c.req.query('limit') || '50');

  const timeThresholds: Record<string, number> = {
    '1h': 60 * 60 * 1000,
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
    '30d': 30 * 24 * 60 * 60 * 1000
  };

  const threshold = Date.now() - (timeThresholds[timeRange] || timeThresholds['24h']);

  const trending = await c.env.DB.prepare(`
    SELECT
      ue.*,
      bm.title,
      bm.og_title,
      bm.description,
      bm.og_image,
      COUNT(DISTINCT b.user_address) as recent_bookmarks,
      GROUP_CONCAT(DISTINCT up.farcaster_username) as top_users
    FROM url_entries ue
    LEFT JOIN bookmark_metadata bm ON bm.url_hash = ue.url_hash
    LEFT JOIN bookmarks b ON b.url_hash = ue.url_hash AND b.created_at > ?
    LEFT JOIN user_profiles up ON up.user_address = b.user_address AND up.reputation_score > 100
    GROUP BY ue.id
    HAVING recent_bookmarks > 0
    ORDER BY recent_bookmarks DESC, ue.trending_score DESC
    LIMIT ?
  `).bind(new Date(threshold).toISOString(), limit).all();

  return c.json(trending.results);
});

export { entries as entryRoutes };
```

### Project Structure

```
workers/
├── api/
│   ├── src/
│   │   ├── index.ts              # Main Hono app
│   │   ├── types/
│   │   │   └── index.ts          # TypeScript interfaces
│   │   ├── middleware/
│   │   │   ├── auth.ts           # Authentication middleware
│   │   │   ├── ens.ts            # ENS resolution middleware
│   │   │   └── rateLimit.ts      # Rate limiting
│   │   ├── routes/
│   │   │   ├── webhooks.ts       # EAS webhook handlers
│   │   │   ├── bookmarks.ts      # Bookmark CRUD operations
│   │   │   ├── collections.ts    # Collection management
│   │   │   ├── entries.ts        # URL entry pages
│   │   │   └── users.ts          # User profiles
│   │   ├── services/
│   │   │   ├── ens.ts            # ENS resolution service
│   │   │   ├── metadata.ts       # OGP metadata extraction
│   │   │   └── tags.ts           # Tag processing
│   │   └── utils/
│   │       ├── crypto.ts         # Hashing utilities
│   │       ├── validation.ts     # Data validation
│   │       └── format.ts         # Data formatting
│   ├── package.json
│   ├── wrangler.jsonc            # Cloudflare configuration
│   └── tsconfig.json
├── metadata-enricher/
│   ├── src/
│   │   ├── index.ts              # Queue consumer
│   │   └── enricher.ts           # Metadata processing
│   ├── package.json
│   └── wrangler.jsonc
└── tag-processor/
    ├── src/
    │   ├── index.ts              # AI-powered tag processing
    │   └── categorizer.ts        # Tag categorization
    ├── package.json
    └── wrangler.jsonc
```

### Package.json for Hono Worker

```json
{
  "name": "bookmark-api",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "wrangler dev",
    "deploy": "wrangler deploy",
    "db:generate": "wrangler d1 execute bookmark-db --local --file=./schema.sql",
    "db:migrate": "wrangler d1 execute bookmark-db --file=./schema.sql",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "hono": "^4.0.0",
    "@hono/zod-validator": "^0.2.0",
    "zod": "^3.22.0",
    "ethers": "^6.0.0"
  },
  "devDependencies": {
    "@cloudflare/workers-types": "^4.0.0",
    "@types/node": "^20.0.0",
    "typescript": "^5.0.0",
    "wrangler": "^3.0.0"
  }
}
```

### Updated Wrangler Configuration

```jsonc
// workers/api/wrangler.jsonc
{
  "name": "bookmark-api",
  "main": "src/index.ts",
  "compatibility_date": "2024-01-01",
  "node_compat": true,
  "vars": {
    "JWT_SECRET": "your-jwt-secret",
    "ENVIRONMENT": "production"
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "bookmark-db",
      "database_id": "your-database-id"
    }
  ],
  "queues": {
    "producers": [
      {
        "queue": "bookmark-enrichment",
        "binding": "QUEUE"
      }
    ]
  },
  "kv_namespaces": [
    {
      "binding": "KV",
      "id": "your-kv-namespace-id"
    }
  ],
  "ai": {
    "binding": "AI"
  },
  "routes": [
    { "pattern": "api.yourdomain.com/*", "zone_name": "yourdomain.com" }
  ]
}
```

### URL Normalization Service

```typescript
// workers/api/src/services/url.ts
export class URLNormalizationService {

  /**
   * Normalize URL for consistent storage and lookup
   * Handles trailing slashes, query parameters, fragments, etc.
   */
  static normalizeURL(inputURL: string): {
    originalURL: string;
    normalizedURL: string;
    canonicalURL: string;
    urlHash: string;
  } {
    try {
      const url = new URL(inputURL);

      // Step 1: Basic normalization
      let normalized = url.protocol + '//' + url.hostname.toLowerCase();

      // Add port if not default
      if (url.port &&
          !((url.protocol === 'http:' && url.port === '80') ||
            (url.protocol === 'https:' && url.port === '443'))) {
        normalized += ':' + url.port;
      }

      // Step 2: Path normalization
      let pathname = url.pathname;

      // Remove trailing slash except for root
      if (pathname.length > 1 && pathname.endsWith('/')) {
        pathname = pathname.slice(0, -1);
      }

      // Decode percent-encoded characters
      pathname = decodeURIComponent(pathname);

      // Remove duplicate slashes
      pathname = pathname.replace(/\/+/g, '/');

      normalized += pathname;

      // Step 3: Query parameter normalization
      if (url.search) {
        // Sort query parameters for consistency
        const params = new URLSearchParams(url.search);
        const sortedParams = new URLSearchParams();

        // Sort parameters alphabetically
        Array.from(params.keys()).sort().forEach(key => {
          const values = params.getAll(key).sort();
          values.forEach(value => sortedParams.append(key, value));
        });

        // Filter out tracking parameters
        const trackingParams = [
          'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
          'fbclid', 'gclid', 'dclid', 'msclkid', 'twclid',
          '_ga', '_gid', '_gac', 'ref', 'source'
        ];

        trackingParams.forEach(param => sortedParams.delete(param));

        const queryString = sortedParams.toString();
        if (queryString) {
          normalized += '?' + queryString;
        }
      }

      // Step 4: Generate canonical URL (for metadata)
      const canonical = this.generateCanonicalURL(url);

      // Step 5: Generate hash for lookup
      const urlHash = this.generateURLHash(normalized);

      return {
        originalURL: inputURL,
        normalizedURL: normalized,
        canonicalURL: canonical,
        urlHash
      };

    } catch (error) {
      // If URL parsing fails, use original URL
      const urlHash = this.generateURLHash(inputURL);
      return {
        originalURL: inputURL,
        normalizedURL: inputURL,
        canonicalURL: inputURL,
        urlHash
      };
    }
  }

  /**
   * Generate canonical URL for metadata purposes
   * Less aggressive normalization to preserve original intent
   */
  private static generateCanonicalURL(url: URL): string {
    let canonical = url.protocol + '//' + url.hostname.toLowerCase();

    if (url.port &&
        !((url.protocol === 'http:' && url.port === '80') ||
          (url.protocol === 'https:' && url.port === '443'))) {
      canonical += ':' + url.port;
    }

    canonical += url.pathname;

    // Preserve important query parameters
    if (url.search) {
      const params = new URLSearchParams(url.search);
      const importantParams = new URLSearchParams();

      // Keep non-tracking parameters
      const trackingParams = new Set([
        'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
        'fbclid', 'gclid', 'dclid', 'msclkid', 'twclid',
        '_ga', '_gid', '_gac', 'ref', 'source'
      ]);

      params.forEach((value, key) => {
        if (!trackingParams.has(key)) {
          importantParams.append(key, value);
        }
      });

      const queryString = importantParams.toString();
      if (queryString) {
        canonical += '?' + queryString;
      }
    }

    return canonical;
  }

  /**
   * Generate URL hash for database storage
   */
  private static generateURLHash(normalizedURL: string): string {
    return crypto.createHash('sha256').update(normalizedURL).digest('hex').substring(0, 16);
  }

  /**
   * Domain-specific normalization rules
   */
  static applyDomainSpecificRules(url: URL): URL {
    const hostname = url.hostname.toLowerCase();

    // Twitter/X URL normalization
    if (hostname === 'twitter.com' || hostname === 'x.com') {
      // Remove tracking parameters
      url.searchParams.delete('s');
      url.searchParams.delete('t');
      url.searchParams.delete('ref_src');
      url.searchParams.delete('ref_url');
    }

    // YouTube URL normalization
    else if (hostname === 'youtube.com' || hostname === 'www.youtube.com') {
      // Preserve video ID and playlist, remove others
      const videoId = url.searchParams.get('v');
      const playlistId = url.searchParams.get('list');
      url.search = '';
      if (videoId) url.searchParams.set('v', videoId);
      if (playlistId) url.searchParams.set('list', playlistId);
    }

    // GitHub URL normalization
    else if (hostname === 'github.com') {
      // Remove tab parameters
      url.searchParams.delete('tab');
    }

    // Medium URL normalization
    else if (hostname.includes('medium.com')) {
      // Remove tracking parameters
      url.searchParams.delete('source');
      url.searchParams.delete('sk');
    }

    return url;
  }

  /**
   * Find existing URL entries that might match the normalized URL
   */
  static async findExistingURLEntry(
    db: D1Database,
    normalizedURL: string
  ): Promise<any> {
    const urlHash = this.generateURLHash(normalizedURL);

    // Try exact match first
    let entry = await db.prepare(`
      SELECT * FROM url_entries WHERE url_hash = ?
    `).bind(urlHash).first();

    if (entry) return entry;

    // Try to find similar URLs (with/without trailing slash)
    const variations = this.generateURLVariations(normalizedURL);

    for (const variation of variations) {
      const variationHash = this.generateURLHash(variation);
      entry = await db.prepare(`
        SELECT * FROM url_entries WHERE url_hash = ?
      `).bind(variationHash).first();

      if (entry) return entry;
    }

    return null;
  }

  /**
   * Generate common URL variations for lookup
   */
  private static generateURLVariations(url: string): string[] {
    const variations: string[] = [];

    try {
      const urlObj = new URL(url);

      // Variation 1: with/without trailing slash
      if (urlObj.pathname.endsWith('/')) {
        const withoutSlash = url.slice(0, -1);
        variations.push(withoutSlash);
      } else {
        const withSlash = url + '/';
        variations.push(withSlash);
      }

      // Variation 2: with/without www
      if (urlObj.hostname.startsWith('www.')) {
        const withoutWww = url.replace('www.', '');
        variations.push(withoutWww);
      } else {
        const withWww = url.replace(urlObj.hostname, 'www.' + urlObj.hostname);
        variations.push(withWww);
      }

      // Variation 3: http vs https
      if (urlObj.protocol === 'https:') {
        const httpVersion = url.replace('https:', 'http:');
        variations.push(httpVersion);
      } else {
        const httpsVersion = url.replace('http:', 'https:');
        variations.push(httpsVersion);
      }

    } catch (error) {
      // If URL parsing fails, return empty array
    }

    return variations;
  }
}
```

### Updated Entry Routes with URL Normalization

```typescript
// workers/api/src/routes/entries.ts (updated)
import { Hono } from 'hono';
import { URLNormalizationService } from '../services/url';

const entries = new Hono();

// Get entry page data for a specific URL
entries.get('/:hash', async (c) => {
  const { hash } = c.req.param();

  // First try to find by hash
  let entry = await c.env.DB.prepare(`
    SELECT
      ue.*,
      bm.title,
      bm.og_title,
      bm.description,
      bm.og_image
    FROM url_entries ue
    LEFT JOIN bookmark_metadata bm ON bm.url_hash = ue.url_hash
    WHERE ue.url_hash = ?
  `).bind(hash).first();

  if (!entry) {
    return c.json({ error: 'Entry not found' }, 404);
  }

  return c.json(entry);
});

// Get entry by URL (with normalization)
entries.get('/url/:encodedUrl', async (c) => {
  const encodedUrl = c.req.param('encodedUrl');
  const originalURL = decodeURIComponent(encodedUrl);

  // Normalize the URL
  const { normalizedURL, urlHash } = URLNormalizationService.normalizeURL(originalURL);

  // Find existing entry
  let entry = await URLNormalizationService.findExistingURLEntry(c.env.DB, normalizedURL);

  if (!entry) {
    return c.json({ error: 'Entry not found', suggestions: {
      normalizedURL,
      urlHash,
      message: 'No bookmarks found for this URL yet'
    }}, 404);
  }

  // Get metadata
  const metadata = await c.env.DB.prepare(`
    SELECT * FROM bookmark_metadata WHERE url_hash = ?
  `).bind(entry.url_hash).first();

  return c.json({
    ...entry,
    metadata,
    normalization: {
      originalURL,
      normalizedURL,
      canonicalURL: entry.normalized_url
    }
  });
});

// Create or update URL entry
entries.post('/create', async (c) => {
  const { url } = await c.req.json();

  if (!url) {
    return c.json({ error: 'URL is required' }, 400);
  }

  // Normalize URL
  const { originalURL, normalizedURL, canonicalURL, urlHash } =
    URLNormalizationService.normalizeURL(url);

  // Check if entry already exists
  let entry = await URLNormalizationService.findExistingURLEntry(c.env.DB, normalizedURL);

  if (entry) {
    return c.json({
      exists: true,
      entry,
      urlHash: entry.url_hash
    });
  }

  // Create new entry
  const entryId = crypto.randomUUID();

  await c.env.DB.prepare(`
    INSERT INTO url_entries (
      id, url, url_hash, normalized_url,
      first_bookmarked_at, last_bookmarked_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `).bind(
    entryId,
    canonicalURL,
    urlHash,
    normalizedURL,
    new Date().toISOString(),
    new Date().toISOString()
  ).run();

  return c.json({
    created: true,
    entry: {
      id: entryId,
      url: canonicalURL,
      url_hash: urlHash,
      normalized_url: normalizedURL
    },
    normalization: {
      originalURL,
      normalizedURL,
      canonicalURL
    }
  }, 201);
});

export { entries as entryRoutes };
```

### Updated Webhook Handler with Normalization

```typescript
// workers/api/src/routes/webhooks.ts (updated)
webhooks.post('/eas', async (c) => {
  const payload = await c.req.json<EASWebhookPayload>();
  const ensService = new ENSService(c.env);

  // Resolve attester address
  const userIdentity = await ensService.resolveAddress(payload.attester);

  // Normalize URL
  const { normalizedURL, canonicalURL, urlHash } =
    URLNormalizationService.normalizeURL(payload.data.url);

  // Store bookmark with normalized URL
  const bookmarkId = crypto.randomUUID();
  await c.env.DB.prepare(`
    INSERT INTO bookmarks (id, attestation_id, user_address, url, comment, url_hash)
    VALUES (?, ?, ?, ?, ?, ?)
  `).bind(
    bookmarkId,
    payload.attestationId,
    userIdentity.user_address,
    canonicalURL,  // Store canonical URL
    payload.data.comment,
    urlHash
  ).run();

  // Create or update URL entry
  let urlEntry = await URLNormalizationService.findExistingURLEntry(c.env.DB, normalizedURL);

  if (!urlEntry) {
    const entryId = crypto.randomUUID();
    await c.env.DB.prepare(`
      INSERT INTO url_entries (
        id, url, url_hash, normalized_url,
        total_bookmarks, first_bookmarked_at, last_bookmarked_at
      ) VALUES (?, ?, ?, ?, 1, ?, ?)
    `).bind(
      entryId,
      canonicalURL,
      urlHash,
      normalizedURL,
      new Date().toISOString(),
      new Date().toISOString()
    ).run();
  } else {
    // Update existing entry
    await c.env.DB.prepare(`
      UPDATE url_entries
      SET total_bookmarks = total_bookmarks + 1,
          last_bookmarked_at = ?
      WHERE id = ?
    `).bind(new Date().toISOString(), urlEntry.id).run();
  }

  // Queue metadata enrichment
  await c.env.QUEUE.send({
    type: 'ENRICH_METADATA',
    bookmarkId,
    url: canonicalURL,
    urlHash
  });

  return c.json({ success: true, bookmarkId, urlHash });
});
```

This URL normalization implementation provides:
  const entry = await env.DB.prepare(`
    SELECT
      ue.*,
      bm.title,
      bm.og_title,
      bm.description,
      bm.og_image
    FROM url_entries ue
    LEFT JOIN bookmark_metadata bm ON bm.url_hash = ue.url_hash
    WHERE ue.url_hash = ?
  `).bind(urlHash).first();

  if (!entry) {
    return new Response(JSON.stringify({ error: 'Entry not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  return new Response(JSON.stringify(entry), {
    headers: { 'Content-Type': 'application/json' }
  });
}

// Get all bookmarks with comments for a specific URL
export async function getBookmarksForURL(request: Request, env: Env) {
  const url = new URL(request.url);
  const urlHash = url.searchParams.get('url_hash');
  const limit = parseInt(url.searchParams.get('limit') || '20');
  const offset = parseInt(url.searchParams.get('offset') || '0');
  const sortBy = url.searchParams.get('sort') || 'newest'; // newest, oldest, popular

  let orderClause = 'b.created_at DESC';
  if (sortBy === 'oldest') orderClause = 'b.created_at ASC';
  if (sortBy === 'popular') orderClause = 'up.reputation_score DESC, b.created_at DESC';

  const bookmarks = await env.DB.prepare(`
    SELECT
      b.id,
      b.user_address,
      b.comment,
      b.created_at,
      up.ens_name,
      up.farcaster_username,
      up.avatar_url,
      up.reputation_score,
      GROUP_CONCAT(t.name) as tags
    FROM bookmarks b
    LEFT JOIN user_profiles up ON up.user_address = b.user_address
    LEFT JOIN bookmark_tags bt ON bt.bookmark_id = b.id
    LEFT JOIN tags t ON t.id = bt.tag_id
    WHERE b.url_hash = ?
    GROUP BY b.id
    ORDER BY ${orderClause}
    LIMIT ? OFFSET ?
  `).bind(urlHash, limit, offset).all();

  return new Response(JSON.stringify({
    bookmarks: bookmarks.results,
    hasMore: bookmarks.results?.length === limit
  }), {
    headers: { 'Content-Type': 'application/json' }
  });
}

// Get trending URL entries
export async function getTrendingEntries(request: Request, env: Env) {
  const url = new URL(request.url);
  const timeRange = url.searchParams.get('range') || '24h'; // 1h, 24h, 7d, 30d
  const limit = parseInt(url.searchParams.get('limit') || '50');

  // Calculate time threshold based on range
  const timeThresholds: Record<string, number> = {
    '1h': 60 * 60 * 1000,
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
    '30d': 30 * 24 * 60 * 60 * 1000
  };

  const threshold = Date.now() - (timeThresholds[timeRange] || timeThresholds['24h']);

  const trending = await env.DB.prepare(`
    SELECT
      ue.*,
      bm.title,
      bm.og_title,
      bm.description,
      bm.og_image,
      COUNT(DISTINCT b.user_address) as recent_bookmarks,
      GROUP_CONCAT(DISTINCT up.farcaster_username) as top_users
    FROM url_entries ue
    LEFT JOIN bookmark_metadata bm ON bm.url_hash = ue.url_hash
    LEFT JOIN bookmarks b ON b.url_hash = ue.url_hash AND b.created_at > ?
    LEFT JOIN user_profiles up ON up.user_address = b.user_address AND up.reputation_score > 100
    GROUP BY ue.id
    HAVING recent_bookmarks > 0
    ORDER BY recent_bookmarks DESC, ue.trending_score DESC
    LIMIT ?
  `).bind(new Date(threshold).toISOString(), limit).all();

  return new Response(JSON.stringify(trending.results), {
    headers: { 'Content-Type': 'application/json' }
  });
}
```

### ENS Resolution and Caching

```typescript
// ENS resolution service
export class ENSService {
  private provider: ethers.Provider;
  private cache: Map<string, { name: string; timestamp: number }> = new Map();
  private CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

  async resolveAddress(addressOrENS: string): Promise<UserIdentity> {
    // If it's an ENS name, resolve to address
    if (addressOrENS.endsWith('.eth')) {
      const address = await this.provider.resolveName(addressOrENS);
      if (!address) {
        throw new Error(`ENS name ${addressOrENS} not found`);
      }
      return this.getOrCreateUserIdentity(address, addressOrENS);
    }

    // If it's an address, reverse resolve to ENS
    return this.getOrCreateUserIdentity(addressOrENS);
  }

  async getOrCreateUserIdentity(address: string, knownENS?: string): Promise<UserIdentity> {
    // Get from database first
    let profile = await env.DB.prepare(`
      SELECT * FROM user_profiles WHERE user_address = ?
    `).bind(address).first();

    if (!profile) {
      // Create new profile
      profile = await this.createUserProfile(address, knownENS);
    } else if (this.shouldRefreshENS(profile)) {
      // Refresh ENS if stale
      profile = await this.refreshUserENS(profile);
    }

    return profile;
  }

  private async createUserProfile(address: string, knownENS?: string): Promise<UserIdentity> {
    let ensName = knownENS;
    let ensAvatar = null;

    if (!ensName) {
      // Reverse resolve ENS name
      try {
        ensName = await this.provider.lookupAddress(address);
        if (ensName) {
          ensAvatar = await this.provider.getAvatar(ensName);
        }
      } catch (error) {
        console.log(`ENS resolution failed for ${address}:`, error);
      }
    }

    const profile = {
      user_address: address,
      ens_name: ensName,
      ens_avatar: ensAvatar,
      ens_last_verified: new Date(),
      created_at: new Date()
    };

    await env.DB.prepare(`
      INSERT INTO user_profiles (
        user_address, ens_name, ens_avatar, ens_last_verified, created_at
      ) VALUES (?, ?, ?, ?, ?)
    `).bind(
      profile.user_address,
      profile.ens_name,
      profile.ens_avatar,
      profile.ens_last_verified.toISOString(),
      profile.created_at.toISOString()
    ).run();

    // Record ENS history
    if (ensName) {
      await this.recordENSHistory(address, ensName, 'resolved');
    }

    return profile;
  }

  private async refreshUserENS(profile: UserIdentity): Promise<UserIdentity> {
    try {
      const currentENS = await this.provider.lookupAddress(profile.user_address);
      const currentAvatar = currentENS ? await this.provider.getAvatar(currentENS) : null;

      // Check if ENS changed
      if (currentENS !== profile.ens_name) {
        await this.recordENSHistory(profile.user_address, currentENS || '',
          currentENS ? 'resolved' : 'expired');
      }

      // Update profile
      await env.DB.prepare(`
        UPDATE user_profiles
        SET ens_name = ?, ens_avatar = ?, ens_last_verified = ?, updated_at = ?
        WHERE user_address = ?
      `).bind(
        currentENS,
        currentAvatar,
        new Date().toISOString(),
        new Date().toISOString(),
        profile.user_address
      ).run();

      return {
        ...profile,
        ens_name: currentENS,
        ens_avatar: currentAvatar,
        ens_last_verified: new Date()
      };
    } catch (error) {
      console.error(`Failed to refresh ENS for ${profile.user_address}:`, error);
      return profile;
    }
  }

  private async recordENSHistory(address: string, ensName: string, eventType: string): Promise<void> {
    await env.DB.prepare(`
      INSERT INTO ens_history (user_address, ens_name, event_type, verified_at)
      VALUES (?, ?, ?, ?)
    `).bind(address, ensName, eventType, new Date().toISOString()).run();
  }

  private shouldRefreshENS(profile: UserIdentity): boolean {
    if (!profile.ens_last_verified) return true;

    const lastVerified = new Date(profile.ens_last_verified);
    const now = new Date();
    const hoursSinceLastCheck = (now.getTime() - lastVerified.getTime()) / (1000 * 60 * 60);

    // Refresh every 24 hours, or every hour for high-reputation users
    const refreshThreshold = profile.reputation_score > 1000 ? 1 : 24;
    return hoursSinceLastCheck >= refreshThreshold;
  }

  // Batch ENS resolution for user lists
  async batchResolveUsers(addresses: string[]): Promise<Map<string, UserIdentity>> {
    const results = new Map<string, UserIdentity>();
    const addressesToResolve: string[] = [];

    // Get cached/existing profiles
    for (const address of addresses) {
      const cached = this.cache.get(address);
      if (cached && (Date.now() - cached.timestamp) < this.CACHE_TTL) {
        const profile = await env.DB.prepare(`
          SELECT * FROM user_profiles WHERE user_address = ?
        `).bind(address).first();
        if (profile) {
          results.set(address, profile);
          continue;
        }
      }
      addressesToResolve.push(address);
    }

    // Resolve remaining addresses
    for (const address of addressesToResolve) {
      try {
        const identity = await this.getOrCreateUserIdentity(address);
        results.set(address, identity);
        this.cache.set(address, { name: identity.ens_name || '', timestamp: Date.now() });
      } catch (error) {
        console.error(`Failed to resolve ${address}:`, error);
      }
    }

    return results;
  }
}

// Periodic ENS refresh job
export async function refreshStaleENSProfiles(env: Env): Promise<void> {
  const staleProfiles = await env.DB.prepare(`
    SELECT user_address, ens_name, ens_last_verified, reputation_score
    FROM user_profiles
    WHERE ens_last_verified IS NULL
       OR (reputation_score > 1000 AND ens_last_verified < datetime('now', '-1 hour'))
       OR (reputation_score <= 1000 AND ens_last_verified < datetime('now', '-24 hours'))
    LIMIT 100
  `).all();

  const ensService = new ENSService();

  for (const profile of staleProfiles.results) {
    try {
      await ensService.refreshUserENS(profile as UserIdentity);
      // Add delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
    } catch (error) {
      console.error(`Failed to refresh ENS for ${profile.user_address}:`, error);
    }
  }
}

// Webhook handler for EAS with ENS resolution
export async function handleEASWebhookWithENS(request: Request, env: Env) {
  const payload = await request.json() as EASWebhookPayload;
  const ensService = new ENSService();

  // Resolve attester (could be ENS name or address)
  const userIdentity = await ensService.resolveAddress(payload.attester);

  // Store bookmark with resolved address
  await env.DB.prepare(`
    INSERT INTO bookmarks (id, attestation_id, user_address, url, comment)
    VALUES (?, ?, ?, ?, ?)
  `).bind(
    generateId(),
    payload.attestationId,
    userIdentity.user_address, // Always use resolved address
    payload.data.url,
    payload.data.comment
  ).run();

  // Continue with metadata enrichment...
}
```

### Collection Management API

```typescript
// Create a new collection
export async function createCollection(request: Request, env: Env) {
  const { title, description, slug, isPublic = true } = await request.json();
  const userAddress = request.headers.get('X-User-Address'); // From auth middleware

  const collectionId = generateId();

  await env.DB.prepare(`
    INSERT INTO collections (id, user_address, slug, title, description, is_public)
    VALUES (?, ?, ?, ?, ?, ?)
  `).bind(collectionId, userAddress, slug, title, description, isPublic).run();

  return new Response(JSON.stringify({ id: collectionId, slug }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' }
  });
}

// Get collection details with bookmarks
export async function getCollection(request: Request, env: Env) {
  const url = new URL(request.url);
  const pathParts = url.pathname.split('/');
  const userSlug = pathParts[3]; // /api/collections/{user}/{slug}
  const collectionSlug = pathParts[4];

  const collection = await env.DB.prepare(`
    SELECT
      c.*,
      up.ens_name,
      up.farcaster_username,
      up.avatar_url,
      COUNT(DISTINCT cf.user_address) as follower_count
    FROM collections c
    LEFT JOIN user_profiles up ON up.user_address = c.user_address
    LEFT JOIN collection_follows cf ON cf.collection_id = c.id
    WHERE c.user_address = ? AND c.slug = ?
    GROUP BY c.id
  `).bind(userSlug, collectionSlug).first();

  if (!collection) {
    return new Response(JSON.stringify({ error: 'Collection not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  // Get bookmarks in the collection
  const bookmarks = await env.DB.prepare(`
    SELECT
      b.*,
      cb.note,
      cb.position,
      bm.title,
      bm.og_title,
      bm.description,
      bm.og_image,
      bm.favicon
    FROM collection_bookmarks cb
    JOIN bookmarks b ON b.id = cb.bookmark_id
    LEFT JOIN bookmark_metadata bm ON bm.bookmark_id = b.id
    WHERE cb.collection_id = ?
    ORDER BY cb.position ASC, cb.added_at DESC
  `).bind(collection.id).all();

  return new Response(JSON.stringify({
    collection,
    bookmarks: bookmarks.results
  }), {
    headers: { 'Content-Type': 'application/json' }
  });
}

// Add bookmark to collection
export async function addBookmarkToCollection(request: Request, env: Env) {
  const { collectionId, bookmarkId, note, position } = await request.json();
  const userAddress = request.headers.get('X-User-Address');

  // Verify user owns the collection
  const collection = await env.DB.prepare(`
    SELECT id FROM collections WHERE id = ? AND user_address = ?
  `).bind(collectionId, userAddress).first();

  if (!collection) {
    return new Response(JSON.stringify({ error: 'Collection not found or unauthorized' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  // Add bookmark to collection
  await env.DB.prepare(`
    INSERT INTO collection_bookmarks (collection_id, bookmark_id, note, position)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (collection_id, bookmark_id) DO UPDATE SET
      note = excluded.note,
      position = excluded.position
  `).bind(collectionId, bookmarkId, note, position).run();

  // Update collection timestamp
  await env.DB.prepare(`
    UPDATE collections SET updated_at = CURRENT_TIMESTAMP WHERE id = ?
  `).bind(collectionId).run();

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' }
  });
}

// Fork a collection
export async function forkCollection(request: Request, env: Env) {
  const { sourceCollectionId, title, slug } = await request.json();
  const userAddress = request.headers.get('X-User-Address');

  // Get source collection
  const sourceCollection = await env.DB.prepare(`
    SELECT * FROM collections WHERE id = ? AND is_public = true
  `).bind(sourceCollectionId).first();

  if (!sourceCollection) {
    return new Response(JSON.stringify({ error: 'Collection not found or not public' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const newCollectionId = generateId();

  // Create forked collection
  await env.DB.prepare(`
    INSERT INTO collections (
      id, user_address, slug, title, description, cover_image, is_public
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).bind(
    newCollectionId,
    userAddress,
    slug,
    title || `${sourceCollection.title} (Fork)`,
    sourceCollection.description,
    sourceCollection.cover_image,
    true
  ).run();

  // Copy bookmarks
  await env.DB.prepare(`
    INSERT INTO collection_bookmarks (collection_id, bookmark_id, note, position)
    SELECT ?, bookmark_id, note, position
    FROM collection_bookmarks
    WHERE collection_id = ?
  `).bind(newCollectionId, sourceCollectionId).run();

  // Record fork relationship
  await env.DB.prepare(`
    INSERT INTO collection_forks (id, source_collection_id, forked_collection_id, forked_by)
    VALUES (?, ?, ?, ?)
  `).bind(generateId(), sourceCollectionId, newCollectionId, userAddress).run();

  // Increment fork count
  await env.DB.prepare(`
    UPDATE collections SET fork_count = fork_count + 1 WHERE id = ?
  `).bind(sourceCollectionId).run();

  return new Response(JSON.stringify({
    id: newCollectionId,
    slug,
    sourceCollectionId
  }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' }
  });
}

// Get public collections (discover page)
export async function getPublicCollections(request: Request, env: Env) {
  const url = new URL(request.url);
  const sortBy = url.searchParams.get('sort') || 'recent'; // recent, popular, trending
  const limit = parseInt(url.searchParams.get('limit') || '20');
  const offset = parseInt(url.searchParams.get('offset') || '0');

  let orderClause = 'c.updated_at DESC';
  if (sortBy === 'popular') orderClause = 'c.like_count DESC';
  if (sortBy === 'trending') orderClause = 'c.view_count DESC';

  const collections = await env.DB.prepare(`
    SELECT
      c.*,
      up.ens_name,
      up.farcaster_username,
      up.avatar_url,
      COUNT(DISTINCT cb.bookmark_id) as bookmark_count,
      COUNT(DISTINCT cf.user_address) as follower_count
    FROM collections c
    LEFT JOIN user_profiles up ON up.user_address = c.user_address
    LEFT JOIN collection_bookmarks cb ON cb.collection_id = c.id
    LEFT JOIN collection_follows cf ON cf.collection_id = c.id
    WHERE c.is_public = true
    GROUP BY c.id
    ORDER BY ${orderClause}
    LIMIT ? OFFSET ?
  `).bind(limit, offset).all();

  return new Response(JSON.stringify(collections.results), {
    headers: { 'Content-Type': 'application/json' }
  });
}
```

### Collection Page Components

```tsx
// apps/web/app/[user]/c/[slug]/page.tsx
export default async function CollectionPage({
  params
}: {
  params: { user: string; slug: string }
}) {
  const { collection, bookmarks } = await getCollection(params.user, params.slug);
  const isOwner = checkIsOwner(collection.user_address);

  return (
    <div className="max-w-6xl mx-auto p-4">
      {/* Collection Header */}
      <header className="bg-white rounded-lg shadow-lg p-6 mb-6">
        {collection.cover_image && (
          <img
            src={collection.cover_image}
            alt={collection.title}
            className="w-full h-48 object-cover rounded-lg mb-4"
          />
        )}

        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold mb-2">{collection.title}</h1>
            <p className="text-gray-600 mb-4">{collection.description}</p>

            {/* Creator Info */}
            <div className="flex items-center gap-3 mb-4">
              <img
                src={collection.avatar_url}
                alt={collection.farcaster_username}
                className="w-10 h-10 rounded-full"
              />
              <div>
                <p className="font-medium">
                  {collection.farcaster_username || collection.ens_name}
                </p>
                <p className="text-sm text-gray-500">
                  {collection.bookmark_count} bookmarks · {collection.follower_count} followers
                </p>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            {isOwner ? (
              <>
                <button className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">
                  Edit Collection
                </button>
                <button className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50">
                  Settings
                </button>
              </>
            ) : (
              <>
                <button className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600">
                  Follow
                </button>
                <button className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50">
                  Fork Collection
                </button>
              </>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="flex gap-6 text-sm text-gray-500 border-t pt-4 mt-4">
          <span>Created {formatDate(collection.created_at)}</span>
          <span>Updated {formatDate(collection.updated_at)}</span>
          <span>{collection.view_count} views</span>
          <span>{collection.fork_count} forks</span>
        </div>
      </header>

      {/* Bookmarks Grid */}
      <div className="grid gap-4">
        {bookmarks.map((bookmark) => (
          <article key={bookmark.id} className="bg-white rounded-lg shadow p-4">
            <div className="flex gap-4">
              {bookmark.og_image && (
                <img
                  src={bookmark.og_image}
                  alt=""
                  className="w-32 h-24 object-cover rounded"
                />
              )}
              <div className="flex-1">
                <h3 className="font-medium mb-1">
                  <a href={bookmark.url} target="_blank" className="hover:underline">
                    {bookmark.og_title || bookmark.title}
                  </a>
                </h3>
                <p className="text-sm text-gray-600 mb-2">{bookmark.description}</p>

                {bookmark.note && (
                  <p className="text-sm bg-yellow-50 p-2 rounded border-l-4 border-yellow-400">
                    📝 {bookmark.note}
                  </p>
                )}

                <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                  <span>{new URL(bookmark.url).hostname}</span>
                  <span>Added {formatDate(bookmark.added_at)}</span>
                </div>
              </div>

              {isOwner && (
                <div className="flex flex-col gap-1">
                  <button className="p-1 hover:bg-gray-100 rounded">↑</button>
                  <button className="p-1 hover:bg-gray-100 rounded">↓</button>
                  <button className="p-1 hover:bg-red-100 rounded text-red-500">×</button>
                </div>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Add Bookmark Button (for owner) */}
      {isOwner && (
        <button className="fixed bottom-6 right-6 w-14 h-14 bg-blue-500 text-white rounded-full shadow-lg hover:bg-blue-600 flex items-center justify-center text-2xl">
          +
        </button>
      )}
    </div>
  );
}
```

## Queue Configuration

### Cloudflare Queues Setup

```jsonc
// wrangler.jsonc
{
  "name": "bookmark-processor",
  "compatibility_date": "2024-01-01",
  "queues": {
    "producers": [
      {
        "queue": "bookmark-enrichment",
        "binding": "QUEUE"
      }
    ],
    "consumers": [
      {
        "queue": "bookmark-enrichment",
        "max_batch_size": 10,
        "max_batch_timeout": 30
      }
    ]
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "bookmarks",
      "database_id": "your-database-id"
    }
  ],
  "ai": {
    "binding": "AI"
  }
}
```

## Error Handling & Retry Logic

```typescript
interface RetryConfig {
  maxAttempts: number;
  backoffMultiplier: number;
  initialDelay: number;
}

export async function processWithRetry(
  job: any,
  env: Env,
  config: RetryConfig = {
    maxAttempts: 3,
    backoffMultiplier: 2,
    initialDelay: 1000
  }
) {
  let attempt = 0;
  let lastError: Error;

  while (attempt < config.maxAttempts) {
    try {
      return await processJob(job, env);
    } catch (error) {
      lastError = error as Error;
      attempt++;

      if (attempt < config.maxAttempts) {
        const delay = config.initialDelay * Math.pow(config.backoffMultiplier, attempt - 1);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  // Store failed job for manual review
  await env.DB.prepare(`
    UPDATE processing_queue
    SET status = 'failed', error = ?, attempts = ?
    WHERE attestation_id = ?
  `).bind(lastError.message, attempt, job.attestationId).run();

  throw lastError;
}
```

## Security Considerations

1. **Webhook Validation**: Verify EAS webhook signatures
2. **Rate Limiting**: Implement per-user rate limits
3. **URL Validation**: Sanitize and validate URLs before fetching
4. **Content Security**: Scan fetched content for malicious patterns
5. **Access Control**: Verify attestation ownership before serving data

## Performance Optimizations

1. **Caching Strategy**
   - Cache metadata for 7 days
   - Use Cloudflare KV for frequently accessed bookmarks
   - Implement stale-while-revalidate pattern

2. **Batch Processing**
   - Group similar URLs by domain
   - Batch database writes
   - Use connection pooling

3. **Edge Computing**
   - Deploy Workers close to users
   - Use Durable Objects for real-time features
   - Implement edge caching

## Monitoring & Analytics

```typescript
// Track key metrics
interface Metrics {
  bookmarksCreated: number;
  metadataEnriched: number;
  tagProcessed: number;
  averageProcessingTime: number;
  errorRate: number;
}

export async function trackMetric(
  env: Env,
  metric: keyof Metrics,
  value: number
) {
  await env.ANALYTICS.writeDataPoint({
    metric,
    value,
    timestamp: Date.now()
  });
}
```

## Frontend Components for Entry Pages

### URL Entry Page Component (Next.js)

```tsx
// apps/web/app/e/[hash]/page.tsx
import { getURLEntry, getBookmarksForURL } from '@/lib/api';

export default async function URLEntryPage({ params }: { params: { hash: string } }) {
  const entry = await getURLEntry(params.hash);
  const bookmarks = await getBookmarksForURL(params.hash);

  return (
    <div className="max-w-4xl mx-auto p-4">
      {/* URL Metadata Section */}
      <article className="bg-white rounded-lg shadow-lg p-6 mb-6">
        <h1 className="text-2xl font-bold mb-2">{entry.og_title || entry.title}</h1>
        <a href={entry.url} target="_blank" className="text-blue-500 hover:underline text-sm">
          {entry.normalized_url}
        </a>
        {entry.og_image && (
          <img src={entry.og_image} alt={entry.title} className="mt-4 rounded-lg max-h-64 object-cover w-full" />
        )}
        <p className="mt-4 text-gray-600">{entry.description}</p>

        {/* Stats */}
        <div className="mt-4 flex gap-4 text-sm text-gray-500">
          <span>{entry.total_bookmarks} users</span>
          <span>First bookmarked: {formatDate(entry.first_bookmarked_at)}</span>
        </div>
      </article>

      {/* Bookmarks List */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold mb-4">Comments ({bookmarks.length})</h2>
        {bookmarks.map((bookmark) => (
          <BookmarkComment key={bookmark.id} bookmark={bookmark} />
        ))}
      </section>
    </div>
  );
}

// Bookmark comment component
function BookmarkComment({ bookmark }: { bookmark: BookmarkWithUser }) {
  return (
    <div className="bg-white rounded-lg p-4 shadow">
      <div className="flex items-start gap-3">
        {/* User Avatar */}
        <img
          src={bookmark.avatar_url || makeBlockie(bookmark.user_address)}
          alt={bookmark.ens_name || bookmark.user_address}
          className="w-10 h-10 rounded-full"
        />

        <div className="flex-1">
          {/* User Info */}
          <div className="flex items-center gap-2 mb-1">
            <a href={`/user/${bookmark.user_address}`} className="font-medium hover:underline">
              {bookmark.farcaster_username || bookmark.ens_name || shortenAddress(bookmark.user_address)}
            </a>
            {bookmark.reputation_score > 100 && (
              <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded">
                ⭐ Top User
              </span>
            )}
            <time className="text-xs text-gray-500">
              {formatRelativeTime(bookmark.created_at)}
            </time>
          </div>

          {/* Comment */}
          {bookmark.comment && (
            <p className="text-gray-800 mb-2">{bookmark.comment}</p>
          )}

          {/* Tags */}
          {bookmark.tags && (
            <div className="flex flex-wrap gap-1">
              {bookmark.tags.split(',').map((tag) => (
                <span key={tag} className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
```

### Trending Entries Page

```tsx
// apps/web/app/trending/page.tsx
export default function TrendingPage() {
  const [timeRange, setTimeRange] = useState('24h');
  const { data: entries, isLoading } = useQuery({
    queryKey: ['trending', timeRange],
    queryFn: () => getTrendingEntries(timeRange)
  });

  return (
    <div className="max-w-6xl mx-auto p-4">
      <header className="mb-6">
        <h1 className="text-2xl font-bold mb-4">Trending Bookmarks</h1>
        <div className="flex gap-2">
          {['1h', '24h', '7d', '30d'].map((range) => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-4 py-2 rounded ${
                timeRange === range
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 hover:bg-gray-200'
              }`}
            >
              {range === '1h' ? 'Last Hour' :
               range === '24h' ? 'Today' :
               range === '7d' ? 'This Week' :
               'This Month'}
            </button>
          ))}
        </div>
      </header>

      <div className="grid gap-4">
        {entries?.map((entry, index) => (
          <article key={entry.id} className="bg-white rounded-lg shadow p-4 hover:shadow-lg transition">
            <div className="flex items-start gap-4">
              <div className="text-2xl font-bold text-gray-400">
                {index + 1}
              </div>

              <div className="flex-1">
                <h2 className="font-medium mb-1">
                  <a href={`/e/${entry.url_hash}`} className="hover:underline">
                    {entry.og_title || entry.title}
                  </a>
                </h2>

                <a href={entry.url} target="_blank" className="text-sm text-gray-500 hover:underline">
                  {new URL(entry.url).hostname}
                </a>

                <p className="text-sm text-gray-600 mt-2 line-clamp-2">
                  {entry.description}
                </p>

                <div className="mt-3 flex items-center gap-4 text-sm">
                  <span className="text-orange-500 font-medium">
                    {entry.recent_bookmarks} users
                  </span>
                  {entry.top_users && (
                    <span className="text-gray-500">
                      Bookmarked by {entry.top_users.split(',').slice(0, 3).join(', ')}
                    </span>
                  )}
                </div>
              </div>

              {entry.og_image && (
                <img
                  src={entry.og_image}
                  alt=""
                  className="w-24 h-24 object-cover rounded"
                />
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
```

## Future Enhancements

1. **AI-Powered Features**
   - Auto-summarization using Workers AI
   - Smart tag suggestions
   - Duplicate detection
   - Content-based recommendations

2. **Social Features**
   - Share bookmark collections
   - Follow other users' bookmarks
   - Farcaster frame integration

3. **Data Export/Import**
   - Export to common formats (JSON, CSV, HTML)
   - Import from browser bookmarks

4. **Advanced Search**
   - Full-text search with Algolia/Typesense
   - Semantic search using embeddings
   - Filter by multiple criteria
   - Search within archived content
