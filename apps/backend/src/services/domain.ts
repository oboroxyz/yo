/**
 * Domain Service
 *
 * Handles domain retrieval and management operations.
 */

/**
 * Domain database record
 */
export interface Domain {
  id: string
  domain: string
  domain_hash: string
  title: string | null
  icon: string | null
  favicon: string | null
  description: string | null
  total_clips: number
  total_urls: number
  first_clipped_at: string | null
  last_clipped_at: string | null
  created_at: string
  updated_at: string
}

/**
 * Pagination options
 */
export interface PaginationOptions {
  limit: number
  offset: number
}

/**
 * Get domain by hash
 *
 * @param db - D1 database instance
 * @param domainHash - 16-character hex hash of the domain
 * @returns Domain record or null if not found
 */
export async function getDomainByHash(db: D1Database, domainHash: string): Promise<Domain | null> {
  const result = await db
    .prepare('SELECT * FROM url_domains WHERE domain_hash = ?')
    .bind(domainHash)
    .first<Domain>()

  return result || null
}

/**
 * Get URLs for a domain with pagination
 *
 * Returns URLs sorted by last_clipped_at descending (most recent first).
 *
 * @param db - D1 database instance
 * @param domainHash - Domain hash
 * @param options - Pagination options
 * @returns Array of URL entries
 */
export async function getUrlsForDomain(
  db: D1Database,
  domainHash: string,
  options: PaginationOptions
): Promise<any[]> {
  const result = await db
    .prepare(
      `SELECT * FROM url_entries
       WHERE domain_hash = ?
       ORDER BY last_clipped_at DESC
       LIMIT ? OFFSET ?`
    )
    .bind(domainHash, options.limit, options.offset)
    .all()

  return result.results
}

/**
 * Get popular domains with pagination
 *
 * Returns domains sorted by total_clips descending (most popular first).
 *
 * @param db - D1 database instance
 * @param options - Pagination options
 * @returns Array of domains
 */
export async function getPopularDomains(db: D1Database, options: PaginationOptions): Promise<Domain[]> {
  const result = await db
    .prepare(
      `SELECT * FROM url_domains
       ORDER BY total_clips DESC, last_clipped_at DESC
       LIMIT ? OFFSET ?`
    )
    .bind(options.limit, options.offset)
    .all<Domain>()

  return result.results
}

/**
 * Get total count of URLs for a domain
 *
 * @param db - D1 database instance
 * @param domainHash - Domain hash
 * @returns Total count of URLs
 */
export async function getUrlCountForDomain(db: D1Database, domainHash: string): Promise<number> {
  const result = await db
    .prepare('SELECT COUNT(*) as count FROM url_entries WHERE domain_hash = ?')
    .bind(domainHash)
    .first<{ count: number }>()

  return result?.count || 0
}
