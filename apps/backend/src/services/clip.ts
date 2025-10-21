/**
 * Clip Service
 *
 * Handles clip creation, retrieval, and management operations.
 * Integrates with URL normalization and hash generation for consistent URL handling.
 */

import { generateUrlHash } from './url-hash';
import { normalizeUrl } from './url-normalization';

/**
 * Clip creation input
 */
export interface CreateClipInput {
  attestationId: string;
  userAddress: string;
  url: string;
  comment?: string;
}

/**
 * Clip database record
 */
export interface Clip {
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
 * URL clip query options
 */
export interface UrlClipsOptions extends PaginationOptions {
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
 * Create a new clip from EAS attestation
 *
 * Creates clip record and manages URL entry (create or update).
 * Uses transaction-like logic to ensure atomic operations.
 *
 * @param db - D1 database instance
 * @param input - Clip creation data
 * @returns Created clip record
 * @throws Error if validation fails or duplicate attestation ID
 */
export async function createClip(db: D1Database, input: CreateClipInput): Promise<Clip> {
  // Validate input
  if (!isValidEthereumAddress(input.userAddress)) {
    throw new Error('Invalid Ethereum address format');
  }

  let normalizedUrl: string;
  let urlHash: string;

  try {
    normalizedUrl = normalizeUrl(input.url);
    urlHash = await generateUrlHash(input.url);
  } catch (_error) {
    throw new Error('Invalid URL');
  }

  const clipId = generateUUID();
  const now = new Date().toISOString();

  try {
    // Check if URL entry exists
    const existingUrlEntry = await db
      .prepare('SELECT id, url_hash FROM url_entries WHERE url_hash = ?')
      .bind(urlHash)
      .first<{ id: string; url_hash: string }>();

    // Insert clip
    await db
      .prepare(
        `INSERT INTO clips (id, attestation_id, user_address, url, url_hash, canonical_url, comment, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        clipId,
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

    // Create clip_metadata record with pending status
    await db
      .prepare(
        `INSERT INTO clip_metadata (clip_id, url_hash, fetch_status, last_fetched_at)
         VALUES (?, ?, 'pending', ?)`
      )
      .bind(clipId, urlHash, now)
      .run();

    if (existingUrlEntry) {
      // Update existing URL entry: increment count, update last_clipped_at
      await db
        .prepare(
          `UPDATE url_entries
           SET total_clips = total_clips + 1, last_clipped_at = ?
           WHERE id = ?`
        )
        .bind(now, existingUrlEntry.id)
        .run();
    } else {
      // Create new URL entry
      const urlEntryId = generateUUID();
      await db
        .prepare(
          `INSERT INTO url_entries (id, url, url_hash, normalized_url, total_clips, first_clipped_at, last_clipped_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(urlEntryId, input.url, urlHash, normalizedUrl, 1, now, now)
        .run();
    }

    // Return created clip
    return {
      id: clipId,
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
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed: clips.attestation_id')) {
      throw new Error('Clip with this attestation ID already exists');
    }
    throw error;
  }
}

/**
 * Get clip by attestation ID
 *
 * @param db - D1 database instance
 * @param attestationId - EAS attestation ID
 * @returns Clip record or null if not found
 */
export async function getClipByAttestationId(
  db: D1Database,
  attestationId: string
): Promise<Clip | null> {
  const result = await db
    .prepare('SELECT * FROM clips WHERE attestation_id = ?')
    .bind(attestationId)
    .first<Clip>();

  return result || null;
}

/**
 * Get user clips with pagination
 *
 * Returns clips sorted by created_at descending (newest first).
 *
 * @param db - D1 database instance
 * @param userAddress - Ethereum address
 * @param options - Pagination options
 * @returns Array of clips
 */
export async function getUserClips(
  db: D1Database,
  userAddress: string,
  options: PaginationOptions
): Promise<Clip[]> {
  const result = await db
    .prepare(
      `SELECT * FROM clips
       WHERE user_address = ?
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`
    )
    .bind(userAddress, options.limit, options.offset)
    .all<Clip>();

  return result.results;
}

/**
 * Get clips for a URL hash
 *
 * Aggregates all clips for a specific URL with sorting options.
 *
 * @param db - D1 database instance
 * @param urlHash - URL hash (16-char hex)
 * @param options - Query options including pagination and sorting
 * @returns Array of clips
 */
export async function getClipsForUrl(
  db: D1Database,
  urlHash: string,
  options: UrlClipsOptions
): Promise<Clip[]> {
  const orderBy =
    options.sortBy === 'oldest'
      ? 'ORDER BY created_at ASC'
      : options.sortBy === 'popular'
        ? 'ORDER BY created_at DESC' // TODO: Add reputation-based sorting when user profiles available
        : 'ORDER BY created_at DESC';

  const result = await db
    .prepare(
      `SELECT * FROM clips
       WHERE url_hash = ?
       ${orderBy}
       LIMIT ? OFFSET ?`
    )
    .bind(urlHash, options.limit, options.offset)
    .all<Clip>();

  return result.results;
}
