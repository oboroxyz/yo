/**
 * Clip Service
 *
 * Handles clip creation, retrieval, and management operations.
 * Integrates with URL normalization and hash generation for consistent URL handling.
 *
 * Data Architecture:
 * - Primary: EAS GraphQL (on-chain attestations) - Source of Truth
 * - Secondary: Backend DB metadata - Optional enrichment
 */

import type { Attestation } from '@yo-box/libs/utils/queries'
import { getAllAttestations, getAttestationById, getAttestationsByAttester, getAttestationsByUrl } from './eas-graphql'
import { extractDomain, generateDomainHash, generateUrlHash } from './url-hash'
import { normalizeUrl } from './url-normalization'

/**
 * Clip creation input
 */
export interface CreateClipInput {
  attestationId: string
  userAddress: string
  url: string
  comment?: string
  tags?: string
  force?: boolean
}

/**
 * Clip database record
 */
export interface Clip {
  id: string
  attestation_id: string
  user_address: string
  url: string
  url_hash: string
  canonical_url: string
  comment: string | null
  tags: string | null
  created_at: string
  updated_at: string
}

/**
 * Clip creation result with metadata about created entities
 */
export interface CreateClipResult extends Clip {
  isNewDomain: boolean
  domain: string
  domainHash: string
}

/**
 * Pagination options
 */
export interface PaginationOptions {
  limit: number
  offset: number
}

/**
 * URL clip query options
 */
export interface UrlClipsOptions extends PaginationOptions {
  sortBy: 'newest' | 'oldest' | 'popular'
}

/**
 * Clip metadata from backend DB (optional enrichment)
 */
export interface ClipMetadata {
  domain: string | null
  domainHash: string | null
  title: string | null
  description: string | null
  image: string | null
  favicon: string | null
  fetchStatus: 'pending' | 'completed' | 'failed'
  lastFetchedAt: string | null
}

const SEARCHABLE_TEXT_COLUMNS = [
  "LOWER(COALESCE(c.comment, ''))",
  'LOWER(c.url)',
  "LOWER(COALESCE(c.tags, ''))",
  "LOWER(COALESCE(ue.title, ''))",
  "LOWER(COALESCE(ue.description, ''))",
  "LOWER(COALESCE(ue.domain, ''))",
  'LOWER(c.user_address)'
] as const

/**
 * Hybrid clip response (on-chain + optional metadata)
 */
export interface HybridClip {
  // On-chain data (source of truth)
  attestationId: string
  attester: string
  url: string
  comment: string | null
  tags: string[] | null
  createdAt: number
  revoked: boolean

  // Optional backend metadata
  meta?: ClipMetadata
}

/**
 * Decode HTML entities
 */
function decodeHtmlEntities(text: string | null): string | null {
  if (!text) return null

  const entities: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#x27;': "'",
    '&#x2F;': '/',
    '&#39;': "'",
    '&apos;': "'",
    '&#x60;': '`',
  }

  return text.replace(/&[#\w]+;/g, (match) => {
    return entities[match] || match
  })
}

/**
 * Validate Ethereum address format
 */
function isValidEthereumAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address)
}

/**
 * Generate UUID v4
 */
function generateUUID(): string {
  return crypto.randomUUID()
}

/**
 * Create a new clip from EAS attestation
 *
 * Creates clip record and manages URL entry (create or update).
 * Uses transaction-like logic to ensure atomic operations.
 *
 * @param db - D1 database instance
 * @param input - Clip creation data
 * @returns Created clip record with domain metadata
 * @throws Error if validation fails or duplicate attestation ID
 */
export async function createClip(db: D1Database, input: CreateClipInput): Promise<CreateClipResult> {
  // Validate input
  if (!isValidEthereumAddress(input.userAddress)) {
    throw new Error('Invalid Ethereum address format')
  }

  let normalizedUrl: string
  let urlHash: string
  let domain: string
  let domainHash: string

  try {
    normalizedUrl = normalizeUrl(input.url)
    urlHash = await generateUrlHash(input.url)
    domain = extractDomain(input.url)
    domainHash = await generateDomainHash(domain)
  } catch (_error) {
    throw new Error('Invalid URL')
  }

  const clipId = generateUUID()
  const now = new Date().toISOString()
  let isNewDomain = false

  try {
    // Check if domain exists
    const existingDomain = await db
      .prepare('SELECT id, domain_hash FROM url_domains WHERE domain_hash = ?')
      .bind(domainHash)
      .first<{ id: string; domain_hash: string }>()

    // Track if this is a new domain
    isNewDomain = !existingDomain

    // Check if URL entry exists
    const existingUrlEntry = await db
      .prepare('SELECT id, url_hash FROM url_entries WHERE url_hash = ?')
      .bind(urlHash)
      .first<{ id: string; url_hash: string }>()

    // Check if clip with this attestation ID already exists
    const existingClip = await db
      .prepare('SELECT * FROM clips WHERE attestation_id = ?')
      .bind(input.attestationId)
      .first<Clip>()

    // Handle force update or insert
    if (existingClip && input.force) {
      // Force update: update existing clip
      await db
        .prepare(
          `UPDATE clips
           SET url = ?, url_hash = ?, canonical_url = ?, comment = ?, tags = ?, updated_at = ?
           WHERE attestation_id = ?`
        )
        .bind(
          input.url,
          urlHash,
          normalizedUrl,
          input.comment || null,
          input.tags || null,
          now,
          input.attestationId
        )
        .run()
    } else {
      // Insert new clip
      await db
        .prepare(
          `INSERT INTO clips (id, attestation_id, user_address, url, url_hash, canonical_url, comment, tags, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          clipId,
          input.attestationId,
          input.userAddress,
          input.url,
          urlHash,
          normalizedUrl,
          input.comment || null,
          input.tags || null,
          now,
          now
        )
        .run()
    }

    // Handle domain creation/update
    if (existingDomain) {
      // Update existing domain: increment clip count, update last_clipped_at
      // If this is a new URL for this domain, also increment url count
      await db
        .prepare(
          `UPDATE url_domains
           SET total_clips = total_clips + 1,
               ${!existingUrlEntry ? 'total_urls = total_urls + 1,' : ''}
               last_clipped_at = ?
           WHERE id = ?`
        )
        .bind(now, existingDomain.id)
        .run()
    } else {
      // Create new domain
      const domainId = generateUUID()
      await db
        .prepare(
          `INSERT INTO url_domains (id, domain, domain_hash, total_clips, total_urls, first_clipped_at, last_clipped_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(domainId, domain, domainHash, 1, 1, now, now, now, now)
        .run()
    }

    // Handle URL entry creation/update
    if (existingUrlEntry) {
      // Update existing URL entry: increment count, update last_clipped_at
      await db
        .prepare(
          `UPDATE url_entries
           SET total_clips = total_clips + 1, last_clipped_at = ?
           WHERE id = ?`
        )
        .bind(now, existingUrlEntry.id)
        .run()
    } else {
      // Create new URL entry with pending metadata fetch status
      const urlEntryId = generateUUID()
      await db
        .prepare(
          `INSERT INTO url_entries (id, url, url_hash, normalized_url, domain, domain_hash, fetch_status, total_clips, first_clipped_at, last_clipped_at)
           VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`
        )
        .bind(urlEntryId, input.url, urlHash, normalizedUrl, domain, domainHash, 1, now, now)
        .run()
    }

    // Return created or updated clip with domain metadata
    return {
      id: existingClip && input.force ? existingClip.id : clipId,
      attestation_id: input.attestationId,
      user_address: input.userAddress,
      url: input.url,
      url_hash: urlHash,
      canonical_url: normalizedUrl,
      comment: input.comment || null,
      tags: input.tags || null,
      created_at: existingClip && input.force ? existingClip.created_at : now,
      updated_at: now,
      isNewDomain,
      domain,
      domainHash
    }
  } catch (error) {
    // Check for duplicate attestation ID
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed: clips.attestation_id')) {
      throw new Error('Clip with this attestation ID already exists')
    }
    throw error
  }
}

/**
 * Store user tags in user_tags table
 *
 * Updates usage count and last_used_at if tag already exists for user,
 * otherwise creates a new entry.
 *
 * @param db - D1 database instance
 * @param userAddress - User's Ethereum address
 * @param tags - Comma-separated tags string
 */
export async function storeUserTags(db: D1Database, userAddress: string, tags: string): Promise<void> {
  // Parse comma-separated tags and normalize
  const tagList = tags
    .split(',')
    .map((tag) => tag.trim().toLowerCase())
    .filter((tag) => tag.length > 0)

  // Store each tag with upsert logic
  for (const tag of tagList) {
    await db
      .prepare(
        `INSERT INTO user_tags (user_address, tag, usage_count, last_used_at, created_at)
         VALUES (?, ?, 1, datetime('now'), datetime('now'))
         ON CONFLICT (user_address, tag)
         DO UPDATE SET
           usage_count = usage_count + 1,
           last_used_at = datetime('now')`
      )
      .bind(userAddress, tag)
      .run()
  }
}

/**
 * Get clip by attestation ID
 *
 * @param db - D1 database instance
 * @param attestationId - EAS attestation ID
 * @returns Clip record or null if not found
 */
export async function getClipByAttestationId(db: D1Database, attestationId: string): Promise<Clip | null> {
  const result = await db
    .prepare('SELECT * FROM clips WHERE attestation_id = ?')
    .bind(attestationId)
    .first<Clip>()

  return result || null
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
    .all<Clip>()

  return result.results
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
        : 'ORDER BY created_at DESC'

  const result = await db
    .prepare(
      `SELECT * FROM clips
       WHERE url_hash = ?
       ${orderBy}
       LIMIT ? OFFSET ?`
    )
    .bind(urlHash, options.limit, options.offset)
    .all<Clip>()

  return result.results
}

/**
 * Extract clip data from EAS attestation
 *
 * Parses decodedDataJson to extract url, comment, and tags.
 */
function attestationToClipData(
  attestation: Attestation & { dataJson: Record<string, string | number | boolean> | null }
): {
  url: string
  comment: string | null
  tags: string | null
} {
  // Handle both array format and flat object format
  let url: string
  let comment: string | null = null
  let tags: string | null = null

  if (Array.isArray(attestation.dataJson)) {
    // Array format: [{name: "url", value: {value: "..."}}, ...]
    type DecodedField = { name: string; value: { value: string } }
    const urlField = attestation.dataJson.find((field: DecodedField) => field.name === 'url') as DecodedField | undefined
    const commentField = attestation.dataJson.find((field: DecodedField) => field.name === 'comment') as DecodedField | undefined
    const tagsField = attestation.dataJson.find((field: DecodedField) => field.name === 'tags') as DecodedField | undefined

    url = urlField?.value?.value || ''
    comment = commentField?.value?.value || null
    tags = tagsField?.value?.value || null
  } else {
    // Flat object format: {url: "...", comment: "...", tags: "..."}
    url = (attestation.dataJson?.url as string) || ''
    comment = (attestation.dataJson?.comment as string) || null
    tags = (attestation.dataJson?.tags as string) || null
  }

  return { url, comment, tags }
}

/**
 * Get metadata for a clip from backend DB
 *
 * Fetches metadata from url_entries table using the clip's url_hash.
 *
 * @param db - D1 database instance
 * @param attestationId - EAS attestation ID
 * @returns Clip metadata or null if not found
 */
async function getClipMetadata(db: D1Database, attestationId: string): Promise<ClipMetadata | null> {
  const result = await db
    .prepare(
      `SELECT ue.domain, ue.domain_hash, ue.title, ue.description, ue.og_image, ue.favicon, ue.fetch_status, ue.last_fetched_at
       FROM url_entries ue
       JOIN clips c ON ue.url_hash = c.url_hash
       WHERE c.attestation_id = ?`
    )
    .bind(attestationId)
    .first<{
      domain: string
      domain_hash: string
      title: string | null
      description: string | null
      og_image: string | null
      favicon: string | null
      fetch_status: 'pending' | 'completed' | 'failed'
      last_fetched_at: string | null
    }>()

  if (!result) {
    return null
  }

  return {
    domain: result.domain,
    domainHash: result.domain_hash,
    title: decodeHtmlEntities(result.title),
    description: decodeHtmlEntities(result.description),
    image: result.og_image,
    favicon: result.favicon,
    fetchStatus: result.fetch_status,
    lastFetchedAt: result.last_fetched_at
  }
}

/**
 * Convert attestation to hybrid clip response
 *
 * @param attestation - EAS attestation with parsed data
 * @param metadata - Optional backend metadata
 * @returns Hybrid clip response
 */
function toHybridClip(
  attestation: Attestation & { dataJson: Record<string, string | number | boolean> | null },
  metadata?: ClipMetadata | null
): HybridClip {
  const { url, comment, tags } = attestationToClipData(attestation)

  // Convert comma-separated tags string to array
  const tagsArray = tags ? tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0) : null

  return {
    attestationId: attestation.id,
    attester: attestation.attester,
    url,
    comment,
    tags: tagsArray,
    createdAt: attestation.timeCreated,
    revoked: attestation.revoked,
    ...(metadata && { meta: metadata })
  }
}

/**
 * Get hybrid clip by attestation ID
 *
 * Fetches on-chain attestation data and optionally enriches with backend metadata.
 *
 * @param db - D1 database instance
 * @param graphqlUrl - The Graph endpoint URL
 * @param attestationId - EAS attestation ID
 * @param includeMeta - Whether to include backend metadata (default: true)
 * @returns Hybrid clip or null if not found
 */
export async function getHybridClipByAttestationId(
  db: D1Database,
  graphqlUrl: string,
  attestationId: string,
  includeMeta = true
): Promise<HybridClip | null> {
  // Fetch on-chain attestation (source of truth)
  const attestation = await getAttestationById(graphqlUrl, attestationId)

  if (!attestation) {
    return null
  }

  // Optionally fetch backend metadata
  let metadata: ClipMetadata | null = null
  if (includeMeta) {
    metadata = await getClipMetadata(db, attestationId)
  }

  return toHybridClip(attestation, metadata)
}

/**
 * Get hybrid clips by user address
 *
 * Fetches on-chain attestations for a user and optionally enriches with backend metadata.
 *
 * @param db - D1 database instance
 * @param graphqlUrl - The Graph endpoint URL
 * @param schemaId - EAS schema ID
 * @param userAddress - Ethereum address
 * @param options - Pagination options
 * @param includeMeta - Whether to include backend metadata (default: true)
 * @returns Array of hybrid clips
 */
export async function getHybridUserClips(
  db: D1Database,
  graphqlUrl: string,
  schemaId: string,
  userAddress: string,
  options: PaginationOptions,
  includeMeta = true
): Promise<HybridClip[]> {
  // Fetch on-chain attestations (source of truth)
  const attestations = await getAttestationsByAttester(graphqlUrl, schemaId, userAddress)

  // Apply pagination to attestations
  const paginatedAttestations = attestations.slice(options.offset, options.offset + options.limit)

  // Optionally fetch metadata for all clips
  if (!includeMeta) {
    return paginatedAttestations.map((attestation) => toHybridClip(attestation))
  }

  // Fetch metadata for each attestation in parallel
  const metadataPromises = paginatedAttestations.map((attestation) => getClipMetadata(db, attestation.id))
  const metadataResults = await Promise.all(metadataPromises)

  return paginatedAttestations.map((attestation, index) =>
    toHybridClip(attestation, metadataResults[index])
  )
}

/**
 * Get hybrid feed clips (all users)
 *
 * Fetches all non-revoked clips from all users, ordered by creation time (newest first).
 * Optionally enriches with backend metadata.
 *
 * @param db - D1 database instance
 * @param graphqlUrl - The Graph endpoint URL
 * @param schemaId - EAS schema ID
 * @param options - Pagination options
 * @param includeMeta - Whether to include backend metadata (default: true)
 * @returns Array of hybrid clips
 */
export async function getHybridFeedClips(
  db: D1Database,
  graphqlUrl: string,
  schemaId: string,
  options: PaginationOptions,
  includeMeta = true
): Promise<HybridClip[]> {
  // Fetch on-chain attestations (source of truth) with pagination
  const attestations = await getAllAttestations(graphqlUrl, schemaId, options.limit, options.offset)

  // Optionally fetch metadata for all clips
  if (!includeMeta) {
    return attestations.map((attestation) => toHybridClip(attestation))
  }

  // Fetch metadata for each attestation in parallel
  const metadataPromises = attestations.map((attestation) => getClipMetadata(db, attestation.id))
  const metadataResults = await Promise.all(metadataPromises)

  return attestations.map((attestation, index) =>
    toHybridClip(attestation, metadataResults[index])
  )
}

export async function searchHybridFeedClips(
  db: D1Database,
  graphqlUrl: string,
  schemaId: string,
  searchTerm: string,
  options: PaginationOptions,
  includeMeta = true
): Promise<HybridClip[]> {
  const terms = searchTerm
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term.length >= 3)

  if (terms.length === 0) {
    return getHybridFeedClips(db, graphqlUrl, schemaId, options, includeMeta)
  }

  const perTermClause = `(${SEARCHABLE_TEXT_COLUMNS.map((column) => `${column} LIKE ?`).join(' OR ')})`
  const whereClause = terms.map(() => perTermClause).join(' AND ')

  const sql = `SELECT DISTINCT c.attestation_id
    FROM clips c
    LEFT JOIN url_entries ue ON c.url_hash = ue.url_hash
    WHERE ${whereClause}
    ORDER BY c.created_at DESC
    LIMIT ? OFFSET ?`

  const bindings: Array<string | number> = []
  for (const term of terms) {
    const likeTerm = `%${term}%`
    for (let i = 0; i < SEARCHABLE_TEXT_COLUMNS.length; i += 1) {
      bindings.push(likeTerm)
    }
  }
  bindings.push(options.limit, options.offset)

  const result = await db.prepare(sql).bind(...bindings).all<{ attestation_id: string }>()
  const attestationIds = result.results?.map((row) => row.attestation_id) ?? []

  if (attestationIds.length === 0) {
    return []
  }

  const clips = await Promise.all(
    attestationIds.map((attestationId) =>
      getHybridClipByAttestationId(db, graphqlUrl, attestationId, includeMeta)
    )
  )

  return clips.filter((clip): clip is HybridClip => Boolean(clip))
}

export async function searchHybridUserClips(
  db: D1Database,
  graphqlUrl: string,
  schemaId: string,
  userAddress: string,
  searchTerm: string,
  options: PaginationOptions,
  includeMeta = true
): Promise<HybridClip[]> {
  const terms = searchTerm
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term.length >= 3)

  if (terms.length === 0) {
    return getHybridUserClips(db, graphqlUrl, schemaId, userAddress, options, includeMeta)
  }

  const perTermClause = `(${SEARCHABLE_TEXT_COLUMNS.map((column) => `${column} LIKE ?`).join(' OR ')})`
  const whereClause = [`LOWER(c.user_address) = ?`, ...terms.map(() => perTermClause)].join(' AND ')

  const sql = `SELECT DISTINCT c.attestation_id
    FROM clips c
    LEFT JOIN url_entries ue ON c.url_hash = ue.url_hash
    WHERE ${whereClause}
    ORDER BY c.created_at DESC
    LIMIT ? OFFSET ?`

  const bindings: Array<string | number> = [userAddress.toLowerCase()]
  for (const term of terms) {
    const likeTerm = `%${term}%`
    for (let i = 0; i < SEARCHABLE_TEXT_COLUMNS.length; i += 1) {
      bindings.push(likeTerm)
    }
  }
  bindings.push(options.limit, options.offset)

  const result = await db.prepare(sql).bind(...bindings).all<{ attestation_id: string }>()
  const attestationIds = result.results?.map((row) => row.attestation_id) ?? []

  if (attestationIds.length === 0) {
    return []
  }

  const clips = await Promise.all(
    attestationIds.map((attestationId) =>
      getHybridClipByAttestationId(db, graphqlUrl, attestationId, includeMeta)
    )
  )

  return clips.filter((clip): clip is HybridClip => Boolean(clip))
}

/**
 * Get hybrid entry clips (clips for a specific URL)
 *
 * Fetches all non-revoked clips for a specific URL from multiple users.
 * Optionally enriches with backend metadata.
 *
 * @param db - D1 database instance
 * @param graphqlUrl - The Graph endpoint URL
 * @param schemaId - EAS schema ID
 * @param url - URL to get clips for
 * @param options - Pagination options
 * @param includeMeta - Whether to include backend metadata (default: true)
 * @returns Array of hybrid clips
 */
export async function getHybridEntryClips(
  db: D1Database,
  graphqlUrl: string,
  schemaId: string,
  url: string,
  options: PaginationOptions,
  includeMeta = true
): Promise<HybridClip[]> {
  // Fetch on-chain attestations (source of truth) for the URL
  const allAttestations = await getAttestationsByUrl(graphqlUrl, schemaId, url)

  // Apply pagination to attestations
  const paginatedAttestations = allAttestations.slice(options.offset, options.offset + options.limit)

  // Optionally fetch metadata for all clips
  if (!includeMeta) {
    return paginatedAttestations.map((attestation) => toHybridClip(attestation))
  }

  // Fetch metadata for each attestation in parallel
  const metadataPromises = paginatedAttestations.map((attestation) => getClipMetadata(db, attestation.id))
  const metadataResults = await Promise.all(metadataPromises)

  return paginatedAttestations.map((attestation, index) =>
    toHybridClip(attestation, metadataResults[index])
  )
}

/**
 * Get hybrid entry clips by URL hash
 *
 * Fetches all non-revoked clips for a specific URL hash from multiple users.
 * Also returns the URL and metadata from url_entries table.
 *
 * @param db - D1 database instance
 * @param graphqlUrl - The Graph endpoint URL
 * @param schemaId - EAS schema ID
 * @param urlHash - URL hash (16-char hex)
 * @param options - Pagination options
 * @param includeMeta - Whether to include backend metadata (default: true)
 * @returns Object with clips array and URL entry metadata
 */
export async function getHybridEntryClipsByHash(
  db: D1Database,
  graphqlUrl: string,
  schemaId: string,
  urlHash: string,
  options: PaginationOptions,
  includeMeta = true
): Promise<{
  clips: HybridClip[]
  urlEntry: {
    url: string
    normalizedUrl: string
    domain: string
    title: string | null
    description: string | null
    image: string | null
    favicon: string | null
  } | null
}> {
  // First, get the URL from url_entries table
  const urlEntry = await db
    .prepare(
      `SELECT url, normalized_url, domain, title, description, og_image, favicon
       FROM url_entries
       WHERE url_hash = ?`
    )
    .bind(urlHash)
    .first<{
      url: string
      normalized_url: string
      domain: string
      title: string | null
      description: string | null
      og_image: string | null
      favicon: string | null
    }>()

  if (!urlEntry) {
    return { clips: [], urlEntry: null }
  }

  // Fetch clips for this URL
  const clips = await getHybridEntryClips(
    db,
    graphqlUrl,
    schemaId,
    urlEntry.url,
    options,
    includeMeta
  )

  return {
    clips,
    urlEntry: {
      url: urlEntry.url,
      normalizedUrl: urlEntry.normalized_url,
      domain: urlEntry.domain,
      title: decodeHtmlEntities(urlEntry.title),
      description: decodeHtmlEntities(urlEntry.description),
      image: urlEntry.og_image,
      favicon: urlEntry.favicon
    }
  }
}
