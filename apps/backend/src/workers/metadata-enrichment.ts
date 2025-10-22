/**
 * Metadata Enrichment Worker
 *
 * Background processing for fetching external URLs and extracting metadata.
 * Uses ExecutionContext.waitUntil() for non-blocking execution.
 */

import type { D1Database } from '@cloudflare/workers-types'

/**
 * Metadata enrichment job parameters
 */
export interface MetadataEnrichmentJob {
  clipId: string
  url: string
  urlHash: string
  domainHash: string
}

/**
 * Parsed metadata from HTML content
 */
interface ParsedMetadata {
  title: string | null
  ogTitle: string | null
  description: string | null
  ogDescription: string | null
  ogImage: string | null
  favicon: string | null
  icon: string | null // Domain icon (apple-touch-icon, etc.)
  author: string | null
  publishedDate: string | null
}

/**
 * Validate URL protocol is HTTP or HTTPS only
 */
function isValidProtocol(url: string): boolean {
  try {
    const parsedUrl = new URL(url)
    return parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Parse Open Graph tags and metadata from HTML
 */
function parseMetadata(html: string, baseUrl: string): ParsedMetadata {
  // Simple regex-based parser (works in Workers runtime without DOM API)
  const getMetaContent = (property: string): string | null => {
    const ogRegex = new RegExp(`<meta\\s+property=["']${property}["']\\s+content=["']([^"']+)["']`, 'i')
    const nameRegex = new RegExp(`<meta\\s+name=["']${property}["']\\s+content=["']([^"']+)["']`, 'i')

    const ogMatch = html.match(ogRegex)
    if (ogMatch) return ogMatch[1]

    const nameMatch = html.match(nameRegex)
    if (nameMatch) return nameMatch[1]

    return null
  }

  const getTitle = (): string | null => {
    const match = html.match(/<title[^>]*>([^<]+)<\/title>/i)
    return match ? match[1].trim() : null
  }

  const getFavicon = (): string | null => {
    // Look for link rel="icon" or link rel="shortcut icon"
    const iconRegex = /<link[^>]+rel=["'](?:shortcut )?icon["'][^>]+href=["']([^"']+)["']/i
    const hrefRegex = /<link[^>]+href=["']([^"']+)["'][^>]+rel=["'](?:shortcut )?icon["']/i

    const iconMatch = html.match(iconRegex)
    if (iconMatch) {
      return resolveUrl(iconMatch[1], baseUrl)
    }

    const hrefMatch = html.match(hrefRegex)
    if (hrefMatch) {
      return resolveUrl(hrefMatch[1], baseUrl)
    }

    return null
  }

  const getIcon = (): string | null => {
    // Look for apple-touch-icon or other high-res icons
    const appleTouchRegex = /<link[^>]+rel=["']apple-touch-icon["'][^>]+href=["']([^"']+)["']/i
    const appleTouchHrefRegex = /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']apple-touch-icon["']/i

    const appleMatch = html.match(appleTouchRegex)
    if (appleMatch) {
      return resolveUrl(appleMatch[1], baseUrl)
    }

    const appleHrefMatch = html.match(appleTouchHrefRegex)
    if (appleHrefMatch) {
      return resolveUrl(appleHrefMatch[1], baseUrl)
    }

    // Fallback to any icon with sizes attribute (larger icons)
    const sizedIconRegex = /<link[^>]+rel=["']icon["'][^>]+sizes=["'](\d+x\d+)["'][^>]+href=["']([^"']+)["']/i
    const sizedMatch = html.match(sizedIconRegex)
    if (sizedMatch) {
      return resolveUrl(sizedMatch[2], baseUrl)
    }

    return null
  }

  const resolveUrl = (url: string, base: string): string => {
    try {
      return new URL(url, base).href
    } catch {
      return url
    }
  }

  return {
    title: getTitle(),
    ogTitle: getMetaContent('og:title'),
    description: getMetaContent('description'),
    ogDescription: getMetaContent('og:description'),
    ogImage: getMetaContent('og:image'),
    favicon: getFavicon(),
    icon: getIcon(),
    author: getMetaContent('author'),
    publishedDate: getMetaContent('article:published_time')
  }
}

/**
 * Fetch URL content with timeout and safety controls
 */
async function fetchUrlContent(
  url: string,
  timeoutMs = 10000,
  maxSizeBytes = 5 * 1024 * 1024
): Promise<string> {
  // Validate protocol
  if (!isValidProtocol(url)) {
    throw new Error(`Invalid protocol for URL: ${url}. Only HTTP/HTTPS allowed.`)
  }

  // Create AbortController for timeout
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'yo-clip-bot/1.0'
      }
    })

    clearTimeout(timeoutId)

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const html = await response.text()

    // Check content size and truncate if necessary
    const contentSize = new Blob([html]).size
    if (contentSize > maxSizeBytes) {
      console.warn(
        `[MetadataEnrichment] Content size exceeds 5MB limit for URL: ${url}. ` +
          `Size: ${(contentSize / 1024 / 1024).toFixed(2)}MB. Truncating to 5MB.`
      )

      // Truncate to maxSizeBytes
      const encoder = new TextEncoder()
      const decoder = new TextDecoder()
      const encoded = encoder.encode(html)
      const truncated = encoded.slice(0, maxSizeBytes)
      return decoder.decode(truncated)
    }

    return html
  } catch (error) {
    clearTimeout(timeoutId)

    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`Fetch timeout after ${timeoutMs}ms for URL: ${url}`)
    }

    throw error
  }
}

/**
 * Store metadata in database
 *
 * Updates url_entries table with fetched metadata.
 * Uses url_hash as the key since metadata is URL-level, not clip-level.
 */
async function storeMetadata(
  db: D1Database,
  _clipId: string,
  urlHash: string,
  metadata: ParsedMetadata,
  fetchStatus: 'completed' | 'failed'
): Promise<void> {
  const timestamp = new Date().toISOString()

  await db
    .prepare(
      `
      UPDATE url_entries
      SET title = ?,
          og_title = ?,
          description = ?,
          og_description = ?,
          og_image = ?,
          favicon = ?,
          author = ?,
          published_date = ?,
          fetch_status = ?,
          last_fetched_at = ?
      WHERE url_hash = ?
    `
    )
    .bind(
      metadata.title,
      metadata.ogTitle,
      metadata.description,
      metadata.ogDescription,
      metadata.ogImage,
      metadata.favicon,
      metadata.author,
      metadata.publishedDate,
      fetchStatus,
      timestamp,
      urlHash
    )
    .run()
}

/**
 * Update domain metadata with icon and favicon
 *
 * Updates url_domains table with icon and favicon from parsed metadata.
 * Only updates if the domain doesn't already have these values.
 */
async function updateDomainMetadata(
  db: D1Database,
  domainHash: string,
  favicon: string | null,
  icon: string | null
): Promise<void> {
  // Only update if we have at least one value and domain doesn't have them yet
  if (!favicon && !icon) {
    return
  }

  await db
    .prepare(
      `
      UPDATE url_domains
      SET favicon = COALESCE(favicon, ?),
          icon = COALESCE(icon, ?)
      WHERE domain_hash = ?
    `
    )
    .bind(favicon, icon, domainHash)
    .run()
}

/**
 * Enrich domain metadata by fetching domain homepage
 *
 * Fetches the domain homepage (e.g., https://example.com) and extracts:
 * - title (site name)
 * - description (site description)
 * - icon (apple-touch-icon or high-res icon)
 * - favicon (site favicon)
 *
 * This is called when a domain is first created to populate domain-level metadata.
 */
export async function enrichDomainMetadata(
  domain: string,
  domainHash: string,
  db: D1Database
): Promise<void> {
  try {
    console.log(`[DomainEnrichment] Starting for domain ${domain}`)

    // Construct domain homepage URL
    const domainUrl = `https://${domain}`

    // Validate protocol
    if (!isValidProtocol(domainUrl)) {
      console.error(`[DomainEnrichment] Invalid protocol: ${domainUrl}`)
      return
    }

    // Fetch domain homepage content
    const html = await fetchUrlContent(domainUrl)

    // Parse metadata from HTML
    const metadata = parseMetadata(html, domainUrl)

    // Update domain table with metadata
    await db
      .prepare(
        `
        UPDATE url_domains
        SET title = COALESCE(title, ?),
            description = COALESCE(description, ?),
            icon = COALESCE(icon, ?),
            favicon = COALESCE(favicon, ?),
            image = COALESCE(image, ?)
        WHERE domain_hash = ?
      `
      )
      .bind(
        metadata.ogTitle || metadata.title,
        metadata.ogDescription || metadata.description,
        metadata.icon,
        metadata.favicon,
        metadata.ogImage,
        domainHash
      )
      .run()

    console.log(`[DomainEnrichment] Completed for domain ${domain}`)
  } catch (error) {
    console.error(`[DomainEnrichment] Failed for domain ${domain}:`, error)
    // Don't throw - domain enrichment is optional and shouldn't block clip creation
  }
}

/**
 * Update fetch status only (for failures)
 *
 * Updates url_entries table using url_hash as key.
 */
async function updateFetchStatus(db: D1Database, urlHash: string, fetchStatus: 'failed'): Promise<void> {
  const timestamp = new Date().toISOString()

  await db
    .prepare(
      `
      UPDATE url_entries
      SET fetch_status = ?, last_fetched_at = ?
      WHERE url_hash = ?
    `
    )
    .bind(fetchStatus, timestamp, urlHash)
    .run()
}

/**
 * Main metadata enrichment function
 *
 * Called via ctx.waitUntil() from webhook handler for non-blocking execution.
 * Fetches URL content, parses metadata, and stores in database.
 */
export async function enrichMetadata(job: MetadataEnrichmentJob, db: D1Database): Promise<void> {
  try {
    console.log(`[MetadataEnrichment] Starting for clip ${job.clipId}`)

    // Validate URL protocol before fetching
    if (!isValidProtocol(job.url)) {
      console.error(`[MetadataEnrichment] Invalid protocol: ${job.url}`)
      await updateFetchStatus(db, job.urlHash, 'failed')
      return
    }

    // Fetch URL content with timeout
    const html = await fetchUrlContent(job.url)

    // Parse metadata from HTML
    const metadata = parseMetadata(html, job.url)

    // Store metadata in database
    await storeMetadata(db, job.clipId, job.urlHash, metadata, 'completed')

    // Update domain metadata (icon and favicon)
    await updateDomainMetadata(db, job.domainHash, metadata.favicon, metadata.icon)

    console.log(`[MetadataEnrichment] Completed for clip ${job.clipId}`)
  } catch (error) {
    console.error(`[MetadataEnrichment] Failed for clip ${job.clipId}:`, error)

    // Mark as failed in database
    try {
      await updateFetchStatus(db, job.urlHash, 'failed')
    } catch (dbError) {
      console.error('[MetadataEnrichment] Failed to update fetch status:', dbError)
      // Re-throw database errors (should not be silently swallowed)
      throw dbError
    }
  }
}
