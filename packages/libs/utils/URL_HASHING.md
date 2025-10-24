# URL Hashing Utilities

Shared utilities for generating consistent URL hashes across frontend and backend.

## Overview

These utilities provide:
- **URL Normalization**: Removes tracking params, normalizes domains, sorts query params
- **URL Hashing**: Generates 16-character hex hashes using SHA-256
- **Domain Extraction**: Extracts and normalizes domain names
- **Cross-Platform**: Works in browser, Node.js, Bun, and browser extensions

## Installation

These utilities are part of `@yo-box/libs` and automatically available in:
- ✅ Extension (`apps/extension`)
- ✅ Web (`apps/web`)
- ✅ Backend (`apps/backend`)

## Basic Usage

### Generate URL Hash

```typescript
import { generateUrlHash } from '@yo-box/libs/utils/url-hash'

// Generate hash from URL
const hash = await generateUrlHash('https://example.com/page?utm_source=twitter')
// Returns: "45716cd4cabb4cbc" (16-character hex)

// Use for navigation
window.location.href = `/e/${hash}`
```

### Navigate to Entry Page

```typescript
import { generateUrlHash } from '@yo-box/libs'

async function viewAllClipsForUrl(url: string) {
  const hash = await generateUrlHash(url)
  window.open(`/e/${hash}`, '_blank')
}

// Example usage
viewAllClipsForUrl('https://www.mynawallet.co.jp/page')
// Opens: /e/45716cd4cabb4cbc
```

### React Component Example

```typescript
import { generateUrlHash } from '@yo-box/libs'

export function ClipActions({ url }: { url: string }) {
  const [hash, setHash] = useState<string>()

  useEffect(() => {
    generateUrlHash(url).then(setHash)
  }, [url])

  return (
    <a href={`/e/${hash}`}>
      View all {clipCount} clips for this URL
    </a>
  )
}
```

## API Reference

### `generateUrlHash(url: string): Promise<string>`

Generates a 16-character hex hash for a URL.

**Features:**
- Normalizes URL before hashing (removes tracking params, etc.)
- Same URL always produces same hash
- Different tracking params produce same hash

**Example:**
```typescript
const hash = await generateUrlHash('https://example.com/page?utm_source=twitter')
// "45716cd4cabb4cbc"
```

### `normalizeUrl(url: string): string`

Normalizes a URL using all normalization rules.

**Normalization Steps:**
1. Validate HTTP/HTTPS protocol
2. Apply domain-specific rules (twitter.com → x.com)
3. Remove tracking parameters (utm_*, fbclid, etc.)
4. Sort query parameters alphabetically
5. Remove URL fragments (#section)
6. Normalize trailing slashes

**Example:**
```typescript
import { normalizeUrl } from '@yo-box/libs'

const normalized = normalizeUrl('https://twitter.com/user?utm_source=fb#top')
// "https://x.com/user"
```

### `extractDomain(url: string): string`

Extracts the domain from a URL.

**Example:**
```typescript
import { extractDomain } from '@yo-box/libs'

extractDomain('https://www.example.com/path')
// "example.com"

extractDomain('https://blog.example.com/post/123')
// "blog.example.com"
```

### `generateDomainHash(domain: string): Promise<string>`

Generates a 16-character hex hash for a domain.

**Example:**
```typescript
import { generateDomainHash } from '@yo-box/libs'

const hash = await generateDomainHash('example.com')
// "04a0c024a3c09f51"
```

### `areUrlsEquivalent(url1: string, url2: string): Promise<boolean>`

Checks if two URLs are equivalent after normalization.

**Example:**
```typescript
import { areUrlsEquivalent } from '@yo-box/libs'

const result = await areUrlsEquivalent(
  'https://example.com/page?utm_source=twitter',
  'https://example.com/page'
)
// true
```

## URL Normalization Rules

### Tracking Parameters Removed
- Google Analytics: `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`
- Facebook: `fbclid`
- Google Ads: `gclid`
- Microsoft: `msclkid`
- Twitter: `twclid`
- Other: `ref`, `ref_src`, `_ga`

### Domain-Specific Rules

**Twitter/X:**
```typescript
'https://twitter.com/user' → 'https://x.com/user'
'https://mobile.twitter.com/user' → 'https://x.com/user'
'https://www.twitter.com/user' → 'https://x.com/user'
```

**YouTube:**
```typescript
'https://youtu.be/VIDEO_ID' → 'https://youtube.com/watch?v=VIDEO_ID'
'https://m.youtube.com/watch?v=ID' → 'https://youtube.com/watch?v=ID'
'https://www.youtube.com/watch?v=ID' → 'https://youtube.com/watch?v=ID'
```

**GitHub:**
```typescript
'https://www.github.com/repo' → 'https://github.com/repo'
```

## Use Cases

### 1. Extension: Navigate to Entry Page
```typescript
// In extension popup/content script
import { generateUrlHash } from '@yo-box/libs'

async function openEntryPage(url: string) {
  const hash = await generateUrlHash(url)
  chrome.tabs.create({ url: `https://yo.box/e/${hash}` })
}
```

### 2. Web: Fetch Clips by URL
```typescript
import { generateUrlHash } from '@yo-box/libs'

async function fetchClipsForUrl(url: string) {
  const hash = await generateUrlHash(url)
  const response = await fetch(`/api/e/${hash}`)
  return response.json()
}
```

### 3. Backend: Store Clips by Hash
```typescript
import { generateUrlHash, extractDomain, generateDomainHash } from '@yo-box/libs'

async function processClip(url: string) {
  const urlHash = await generateUrlHash(url)
  const domain = extractDomain(url)
  const domainHash = await generateDomainHash(domain)

  // Store in database
  await db.insert({ url, urlHash, domain, domainHash })
}
```

## Platform Compatibility

Uses **Web Crypto API** (`crypto.subtle.digest`), which is available in:

- ✅ Chrome 37+
- ✅ Firefox 34+
- ✅ Safari 11+
- ✅ Node.js 15+ (with `globalThis.crypto`)
- ✅ Bun (native support)
- ✅ Browser extensions (Chrome/Firefox)

## Error Handling

```typescript
try {
  const hash = await generateUrlHash(url)
} catch (error) {
  // Invalid URL or non-HTTP(S) protocol
  console.error('Failed to generate hash:', error)
}
```

**Common Errors:**
- `Invalid URL or unsupported protocol` - URL is malformed or uses non-HTTP(S) protocol
- `Invalid URL` - Domain extraction failed

## Testing

```bash
# Run tests
bun test packages/libs/utils/url-hash.test.ts
```

## Implementation Details

- **Hash Algorithm**: SHA-256
- **Hash Length**: 16 characters (64 bits)
- **Character Set**: Lowercase hexadecimal (`[a-f0-9]`)
- **Encoding**: UTF-8

## Migration from Backend-Only

The URL hashing logic was previously only available in the backend. It has been:

1. Extracted to `packages/libs/utils/url-hash.ts`
2. Made platform-agnostic (works in browser and Node.js)
3. Re-exported from backend for backward compatibility

**Backend imports still work:**
```typescript
// Old (still works)
import { generateUrlHash } from '../services/url-hash'

// New (recommended)
import { generateUrlHash } from '@yo-box/libs/utils/url-hash'
```
