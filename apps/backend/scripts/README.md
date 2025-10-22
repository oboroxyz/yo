# Backend Scripts

Informational scripts for the yo! backend.

## Overview

These scripts provide guidance on backend operations. The yo! backend uses an **automatic metadata enrichment system** that processes clips in the background, so manual intervention is rarely needed.

## Available Scripts

### sync-clips

**Status:** Informational only

Provides instructions on how clips are synced to the backend.

```bash
bun run sync-clips
```

**What it does:**
- Shows how the automatic clip sync works via the extension
- Provides examples for manual API calls
- Explains the built-in metadata enrichment system

**Key Points:**
- ✅ Clips are **automatically synced** when created via the extension
- ✅ Metadata enrichment happens **automatically** in the background
- ✅ Tags are extracted from EAS attestations and enriched with AI

**Manual Sync Example:**
```bash
curl -X POST "http://localhost:8787/api/clips" \
  -H "Content-Type: application/json" \
  -H "X-User-Address: 0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb4" \
  -d '{
    "attestationId": "0xabc...",
    "url": "https://example.com",
    "comment": "My comment",
    "tags": "web3,blockchain"
  }'
```

---

### enrich-domains

**Status:** Informational only

Provides instructions on domain metadata enrichment.

```bash
bun run enrich-domains
```

**What it does:**
- Explains the automatic domain enrichment system
- Shows how domains are enriched when first encountered
- Provides wrangler commands for manual database queries

**Key Points:**
- ✅ Domains are **automatically enriched** when first clipped
- ✅ Metadata includes title, description, icon, favicon, and image
- ✅ No manual intervention needed

---

## How yo! Backend Works

### Automatic Metadata Enrichment

The yo! backend uses a sophisticated **background worker system** for metadata enrichment:

1. **Clip Creation** → Extension creates on-chain attestation → Calls `/api/clips`
2. **Metadata Enrichment** → Worker fetches URL content → Extracts metadata
3. **Tag Processing** → Extracts keywords → AI suggests tags → Stores with confidence scores
4. **Domain Enrichment** → For new domains → Fetches homepage → Extracts domain metadata

**All of this happens automatically!** No scripts or manual intervention needed.

### Database Access

The backend uses **Cloudflare D1** (SQLite-based serverless database). Direct access from scripts is not recommended because:

- D1 bindings are only available in Workers runtime
- Scripts would need wrangler wrapper for database access
- API endpoints provide better error handling and logging

### Manual Operations

For manual database operations, use **wrangler CLI**:

```bash
# Query domains
wrangler d1 execute yo-db --remote \
  --command "SELECT domain, title, description, icon, favicon FROM url_domains LIMIT 10"

# Query clips
wrangler d1 execute yo-db --remote \
  --command "SELECT * FROM clips ORDER BY created_at DESC LIMIT 10"

# Query tags
wrangler d1 execute yo-db --remote \
  --command "SELECT t.name, ct.source, ct.confidence
             FROM tags t
             JOIN clip_tags ct ON t.id = ct.tag_id
             LIMIT 20"
```

---

## API Endpoints

All backend functionality is exposed via API endpoints:

### Create Clip
```bash
POST /api/clips
{
  "attestationId": "0x...",
  "url": "https://example.com",
  "comment": "Optional comment",
  "tags": "tag1,tag2,tag3"  # Comma-separated
}

Headers:
- X-User-Address: 0x... (required)
```

### Get Clips
```bash
# Get clips for a user
GET /api/clips?userAddress=0x...&limit=20&offset=0

# Get single clip by attestation ID
GET /api/clips?attestationId=0x...

# Response includes metadata and tags
{
  "success": true,
  "data": {
    "attestationId": "0x...",
    "attester": "0x...",
    "url": "https://example.com",
    "comment": "...",
    "meta": {
      "domain": "example.com",
      "title": "...",
      "description": "...",
      "image": "...",
      "tags": [
        { "id": 1, "name": "web3", "source": "user", "confidence": 1.0 },
        { "id": 2, "name": "blockchain", "source": "auto", "confidence": 0.8 }
      ]
    }
  }
}
```

### Get Domain Info
```bash
GET /api/domains/:hash
```

---

## Background Workers

The backend uses several background workers:

### 1. Metadata Enrichment Worker
**File:** `src/workers/metadata-enrichment.ts`

- Fetches URL content
- Extracts Open Graph metadata
- Stores title, description, image, favicon
- Triggers tag processing

### 2. Tag Processing Worker
**File:** `src/workers/tag-processing.ts`

- Extracts keywords from title/description
- Uses Cloudflare AI for tag suggestions
- Stores tags with source tracking (user/auto/social)
- Assigns confidence scores

### 3. Domain Enrichment
**File:** `src/workers/metadata-enrichment.ts` (enrichDomainMetadata)

- Fetches domain homepage
- Extracts domain-level metadata
- Stores icon, favicon, title, description, image
- Only runs once per domain

---

## Development Workflow

### Local Development

```bash
# Start backend
bun run dev

# Create a clip (simulating extension)
curl -X POST "http://localhost:8787/api/clips" \
  -H "Content-Type: application/json" \
  -H "X-User-Address: 0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb4" \
  -d '{
    "attestationId": "0xtest123",
    "url": "https://github.com/anthropics/claude-code",
    "tags": "ai,development,tools"
  }'

# Check metadata enrichment logs
# Look for [MetadataEnrichment] and [TagProcessing] logs
```

### Testing Metadata Enrichment

```bash
# Test with different URLs
curl -X POST "http://localhost:8787/api/clips" \
  -H "Content-Type: application/json" \
  -H "X-User-Address: 0x123..." \
  -d '{"attestationId": "0xtest456", "url": "https://news.ycombinator.com"}'

# Check tags were created
wrangler d1 execute yo-db --remote \
  --command "SELECT * FROM tags ORDER BY usage_count DESC LIMIT 10"
```

---

## Troubleshooting

### Metadata not enriching?

Check the backend logs for errors:
```bash
wrangler tail
```

Look for:
- `[MetadataEnrichment]` - URL fetching and metadata extraction
- `[TagProcessing]` - Tag extraction and AI processing
- `[DomainEnrichment]` - Domain homepage metadata

### Tags not appearing?

Tags are processed **after** metadata enrichment. Check:
1. Metadata enrichment completed successfully
2. Tag processing worker logs
3. Database has tags: `SELECT * FROM tags LIMIT 10`

### Force re-enrich a clip?

Use the `force` parameter:
```bash
curl -X POST "http://localhost:8787/api/clips" \
  -H "Content-Type: application/json" \
  -H "X-User-Address: 0x..." \
  -d '{
    "attestationId": "0x...",
    "url": "https://example.com",
    "force": true
  }'
```

---

## Related Documentation

- **Clip Service:** `src/services/clip.ts` - Core clip creation logic
- **Metadata Worker:** `src/workers/metadata-enrichment.ts` - Background metadata fetching
- **Tag Worker:** `src/workers/tag-processing.ts` - Tag extraction and AI processing
- **API Routes:** `src/routes/clips.ts` - Clip API endpoints
- **Database Schema:** `migrations/` - SQL schema definitions
