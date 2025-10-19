/**
 * Bookmark Service
 *
 * Handles bookmark creation, retrieval, and management operations.
 * Integrates with URL normalization and hash generation for consistent URL handling.
 */

import { generateUrlHash } from './url-hash';
import { normalizeUrl } from './url-normalization';

/**
 * Bookmark creation input
 */
export interface CreateBookmarkInput {
  attestationId: string;
  userAddress: string;
  url: string;
  comment?: string;
}

/**
 * Bookmark database record
 */
export interface Bookmark {
  id: string;
  attestation_id: string;
  user_address: string;
  url: string;
  url_hash: string;
  canonical_url: string;
  comment: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Pagination options
 */
export interface PaginationOptions {
  limit: number;
  offset: number;
}

/**
 * URL bookmark query options
 */
export interface UrlBookmarksOptions extends PaginationOptions {
  sortBy: 'newest' | 'oldest' | 'popular';
}

/**
 * Validate Ethereum address format
 */
function isValidEthereumAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * Generate UUID v4
 */
function generateUUID(): string {
  return crypto.randomUUID();
}

/**
 * Create a new bookmark from EAS attestation
 *
 * Creates bookmark record and manages URL entry (create or update).
 * Uses transaction-like logic to ensure atomic operations.
 *
 * @param db - D1 database instance
 * @param input - Bookmark creation data
 * @returns Created bookmark record
 * @throws Error if validation fails or duplicate attestation ID
 */
export async function createBookmark(db: D1Database, input: CreateBookmarkInput): Promise<Bookmark> {
  // Validate input
  if (!isValidEthereumAddress(input.userAddress)) {
    throw new Error('Invalid Ethereum address format');
  }

  let normalizedUrl: string;
  let urlHash: string;

  try {
    normalizedUrl = normalizeUrl(input.url);
    urlHash = await generateUrlHash(input.url);
  } catch (error) {
    throw new Error('Invalid URL');
  }

  const bookmarkId = generateUUID();
  const now = new Date().toISOString();

  try {
    // Check if URL entry exists
    const existingUrlEntry = await db
      .prepare('SELECT id, url_hash FROM url_entries WHERE url_hash = ?')
      .bind(urlHash)
      .first<{ id: string; url_hash: string }>();

    // Insert bookmark
    await db
      .prepare(
        `INSERT INTO bookmarks (id, attestation_id, user_address, url, url_hash, canonical_url, comment, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        bookmarkId,
        input.attestationId,
        input.userAddress,
        input.url,
        urlHash,
        normalizedUrl,
        input.comment || null,
        now,
        now
      )
      .run();

    // Create bookmark_metadata record with pending status
    await db
      .prepare(
        `INSERT INTO bookmark_metadata (bookmark_id, url_hash, fetch_status, last_fetched_at)
         VALUES (?, ?, 'pending', ?)`
      )
      .bind(bookmarkId, urlHash, now)
      .run();

    if (existingUrlEntry) {
      // Update existing URL entry: increment count, update last_bookmarked_at
      await db
        .prepare(
          `UPDATE url_entries
           SET total_bookmarks = total_bookmarks + 1, last_bookmarked_at = ?
           WHERE id = ?`
        )
        .bind(now, existingUrlEntry.id)
        .run();
    } else {
      // Create new URL entry
      const urlEntryId = generateUUID();
      await db
        .prepare(
          `INSERT INTO url_entries (id, url, url_hash, normalized_url, total_bookmarks, first_bookmarked_at, last_bookmarked_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(urlEntryId, input.url, urlHash, normalizedUrl, 1, now, now)
        .run();
    }

    // Return created bookmark
    return {
      id: bookmarkId,
      attestation_id: input.attestationId,
      user_address: input.userAddress,
      url: input.url,
      url_hash: urlHash,
      canonical_url: normalizedUrl,
      comment: input.comment || null,
      created_at: now,
      updated_at: now,
    };
  } catch (error) {
    // Check for duplicate attestation ID
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed: bookmarks.attestation_id')) {
      throw new Error('Bookmark with this attestation ID already exists');
    }
    throw error;
  }
}

/**
 * Get bookmark by attestation ID
 *
 * @param db - D1 database instance
 * @param attestationId - EAS attestation ID
 * @returns Bookmark record or null if not found
 */
export async function getBookmarkByAttestationId(
  db: D1Database,
  attestationId: string
): Promise<Bookmark | null> {
  const result = await db
    .prepare('SELECT * FROM bookmarks WHERE attestation_id = ?')
    .bind(attestationId)
    .first<Bookmark>();

  return result || null;
}

/**
 * Get user bookmarks with pagination
 *
 * Returns bookmarks sorted by created_at descending (newest first).
 *
 * @param db - D1 database instance
 * @param userAddress - Ethereum address
 * @param options - Pagination options
 * @returns Array of bookmarks
 */
export async function getUserBookmarks(
  db: D1Database,
  userAddress: string,
  options: PaginationOptions
): Promise<Bookmark[]> {
  const result = await db
    .prepare(
      `SELECT * FROM bookmarks
       WHERE user_address = ?
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`
    )
    .bind(userAddress, options.limit, options.offset)
    .all<Bookmark>();

  return result.results;
}

/**
 * Get bookmarks for a URL hash
 *
 * Aggregates all bookmarks for a specific URL with sorting options.
 *
 * @param db - D1 database instance
 * @param urlHash - URL hash (16-char hex)
 * @param options - Query options including pagination and sorting
 * @returns Array of bookmarks
 */
export async function getBookmarksForUrl(
  db: D1Database,
  urlHash: string,
  options: UrlBookmarksOptions
): Promise<Bookmark[]> {
  const orderBy =
    options.sortBy === 'oldest'
      ? 'ORDER BY created_at ASC'
      : options.sortBy === 'popular'
        ? 'ORDER BY created_at DESC' // TODO: Add reputation-based sorting when user profiles available
        : 'ORDER BY created_at DESC';

  const result = await db
    .prepare(
      `SELECT * FROM bookmarks
       WHERE url_hash = ?
       ${orderBy}
       LIMIT ? OFFSET ?`
    )
    .bind(urlHash, options.limit, options.offset)
    .all<Bookmark>();

  return result.results;
}
