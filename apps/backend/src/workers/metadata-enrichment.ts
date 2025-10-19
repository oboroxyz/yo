/**
 * Metadata Enrichment Worker
 *
 * Background processing for fetching external URLs and extracting metadata.
 * Uses ExecutionContext.waitUntil() for non-blocking execution.
 */

import type { D1Database } from '@cloudflare/workers-types';
import type { Ai } from '@cloudflare/workers-types';
import { processTags } from './tag-processing';

/**
 * Metadata enrichment job parameters
 */
export interface MetadataEnrichmentJob {
  bookmarkId: string;
  url: string;
  urlHash: string;
}

/**
 * Parsed metadata from HTML content
 */
interface ParsedMetadata {
  title: string | null;
  ogTitle: string | null;
  description: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  favicon: string | null;
  author: string | null;
  publishedDate: string | null;
}

/**
 * Validate URL protocol is HTTP or HTTPS only
 */
function isValidProtocol(url: string): boolean {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Parse Open Graph tags and metadata from HTML
 */
function parseMetadata(html: string, baseUrl: string): ParsedMetadata {
  // Simple regex-based parser (works in Workers runtime without DOM API)
  const getMetaContent = (property: string): string | null => {
    const ogRegex = new RegExp(
      `<meta\\s+property=["']${property}["']\\s+content=["']([^"']+)["']`,
      'i'
    );
    const nameRegex = new RegExp(
      `<meta\\s+name=["']${property}["']\\s+content=["']([^"']+)["']`,
      'i'
    );

    const ogMatch = html.match(ogRegex);
    if (ogMatch) return ogMatch[1];

    const nameMatch = html.match(nameRegex);
    if (nameMatch) return nameMatch[1];

    return null;
  };

  const getTitle = (): string | null => {
    const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return match ? match[1].trim() : null;
  };

  const getFavicon = (): string | null => {
    // Look for link rel="icon" or link rel="shortcut icon"
    const iconRegex = /<link[^>]+rel=["'](?:shortcut )?icon["'][^>]+href=["']([^"']+)["']/i;
    const hrefRegex = /<link[^>]+href=["']([^"']+)["'][^>]+rel=["'](?:shortcut )?icon["']/i;

    const iconMatch = html.match(iconRegex);
    if (iconMatch) {
      return resolveUrl(iconMatch[1], baseUrl);
    }

    const hrefMatch = html.match(hrefRegex);
    if (hrefMatch) {
      return resolveUrl(hrefMatch[1], baseUrl);
    }

    return null;
  };

  const resolveUrl = (url: string, base: string): string => {
    try {
      return new URL(url, base).href;
    } catch {
      return url;
    }
  };

  return {
    title: getTitle(),
    ogTitle: getMetaContent('og:title'),
    description: getMetaContent('description'),
    ogDescription: getMetaContent('og:description'),
    ogImage: getMetaContent('og:image'),
    favicon: getFavicon(),
    author: getMetaContent('author'),
    publishedDate: getMetaContent('article:published_time'),
  };
}

/**
 * Fetch URL content with timeout and safety controls
 */
async function fetchUrlContent(url: string, timeoutMs = 10000, maxSizeBytes = 5 * 1024 * 1024): Promise<string> {
  // Validate protocol
  if (!isValidProtocol(url)) {
    throw new Error(`Invalid protocol for URL: ${url}. Only HTTP/HTTPS allowed.`);
  }

  // Create AbortController for timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'yo-bookmark-bot/1.0',
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const html = await response.text();

    // Check content size and truncate if necessary
    const contentSize = new Blob([html]).size;
    if (contentSize > maxSizeBytes) {
      console.warn(
        `[MetadataEnrichment] Content size exceeds 5MB limit for URL: ${url}. ` +
        `Size: ${(contentSize / 1024 / 1024).toFixed(2)}MB. Truncating to 5MB.`
      );

      // Truncate to maxSizeBytes
      const encoder = new TextEncoder();
      const decoder = new TextDecoder();
      const encoded = encoder.encode(html);
      const truncated = encoded.slice(0, maxSizeBytes);
      return decoder.decode(truncated);
    }

    return html;
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`Fetch timeout after ${timeoutMs}ms for URL: ${url}`);
    }

    throw error;
  }
}

/**
 * Store metadata in database
 */
async function storeMetadata(
  db: D1Database,
  bookmarkId: string,
  urlHash: string,
  metadata: ParsedMetadata,
  fetchStatus: 'completed' | 'failed'
): Promise<void> {
  const timestamp = new Date().toISOString();

  await db
    .prepare(
      `
      INSERT INTO bookmark_metadata (
        bookmark_id, url_hash, title, og_title, description, og_description,
        og_image, favicon, author, published_date, fetch_status, last_fetched_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (bookmark_id) DO UPDATE SET
        title = excluded.title,
        og_title = excluded.og_title,
        description = excluded.description,
        og_description = excluded.og_description,
        og_image = excluded.og_image,
        favicon = excluded.favicon,
        author = excluded.author,
        published_date = excluded.published_date,
        fetch_status = excluded.fetch_status,
        last_fetched_at = excluded.last_fetched_at
    `
    )
    .bind(
      bookmarkId,
      urlHash,
      metadata.title,
      metadata.ogTitle,
      metadata.description,
      metadata.ogDescription,
      metadata.ogImage,
      metadata.favicon,
      metadata.author,
      metadata.publishedDate,
      fetchStatus,
      timestamp
    )
    .run();
}

/**
 * Update fetch status only (for failures)
 */
async function updateFetchStatus(
  db: D1Database,
  bookmarkId: string,
  fetchStatus: 'failed'
): Promise<void> {
  const timestamp = new Date().toISOString();

  await db
    .prepare(
      `
      UPDATE bookmark_metadata
      SET fetch_status = ?, last_fetched_at = ?
      WHERE bookmark_id = ?
    `
    )
    .bind(bookmarkId, fetchStatus, timestamp)
    .run();
}

/**
 * Main metadata enrichment function
 *
 * Called via ctx.waitUntil() from webhook handler for non-blocking execution.
 * Fetches URL content, parses metadata, and stores in database.
 */
export async function enrichMetadata(
  job: MetadataEnrichmentJob,
  db: D1Database,
  ai: Ai
): Promise<void> {
  try {
    console.log(`[MetadataEnrichment] Starting for bookmark ${job.bookmarkId}`);

    // Validate URL protocol before fetching
    if (!isValidProtocol(job.url)) {
      console.error(`[MetadataEnrichment] Invalid protocol: ${job.url}`);
      await updateFetchStatus(db, job.bookmarkId, 'failed');
      return;
    }

    // Fetch URL content with timeout
    const html = await fetchUrlContent(job.url);

    // Parse metadata from HTML
    const metadata = parseMetadata(html, job.url);

    // Store metadata in database
    await storeMetadata(db, job.bookmarkId, job.urlHash, metadata, 'completed');

    console.log(`[MetadataEnrichment] Completed for bookmark ${job.bookmarkId}`);

    // Process tags inline (task 12)
    await processTags(
      {
        bookmarkId: job.bookmarkId,
        title: metadata.ogTitle || metadata.title,
        description: metadata.ogDescription || metadata.description,
        keywords: [], // Will be extracted from title/description
        userTags: [], // No user tags from metadata enrichment
      },
      db,
      ai
    );
  } catch (error) {
    console.error(
      `[MetadataEnrichment] Failed for bookmark ${job.bookmarkId}:`,
      error
    );

    // Mark as failed in database
    try {
      await updateFetchStatus(db, job.bookmarkId, 'failed');
    } catch (dbError) {
      console.error('[MetadataEnrichment] Failed to update fetch status:', dbError);
      // Re-throw database errors (should not be silently swallowed)
      throw dbError;
    }
  }
}
