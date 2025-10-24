/**
 * URL Hash Service
 *
 * Generates consistent hashes for URLs using SHA-256 and normalization.
 * Provides URL equivalence checking for deduplication.
 *
 * Platform-agnostic: Works in both browser and Node.js/Bun environments using Web Crypto API
 */

import { normalizeUrl } from './url-normalization'

/**
 * Generate a 16-character hex hash for a URL
 *
 * Uses SHA-256 hashing on normalized URLs to ensure consistent
 * hashes across URL variations (tracking params, domain differences, etc.)
 *
 * @param urlString - The URL to hash
 * @returns 16-character hex hash
 * @throws Error if URL is invalid or uses non-HTTP(S) protocol
 *
 * @example
 * const hash = await generateUrlHash('https://example.com/page?utm_source=twitter')
 * // Returns: "45716cd4cabb4cbc" (16-character hex)
 */
export async function generateUrlHash(urlString: string): Promise<string> {
  // Normalize URL first to ensure consistency
  const normalized = normalizeUrl(urlString)

  // Convert string to Uint8Array for hashing
  const encoder = new TextEncoder()
  const data = encoder.encode(normalized)

  // Generate SHA-256 hash using Web Crypto API
  // Available in: browsers, Node.js 15+, Bun, and browser extensions
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)

  // Convert ArrayBuffer to hex string
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')

  // Truncate to 16 characters
  return hashHex.slice(0, 16)
}

/**
 * Check if two URLs are equivalent after normalization
 *
 * URLs are considered equivalent if they produce the same hash
 * after normalization (same content, ignoring tracking params, etc.)
 *
 * @param url1 - First URL to compare
 * @param url2 - Second URL to compare
 * @returns true if URLs are equivalent, false otherwise
 *
 * @example
 * const result = await areUrlsEquivalent(
 *   'https://example.com/page?utm_source=twitter',
 *   'https://example.com/page'
 * )
 * // Returns: true (tracking params are normalized away)
 */
export async function areUrlsEquivalent(url1: string, url2: string): Promise<boolean> {
  try {
    const hash1 = await generateUrlHash(url1)
    const hash2 = await generateUrlHash(url2)
    return hash1 === hash2
  } catch {
    return false
  }
}

/**
 * Extract domain from URL
 *
 * Extracts the hostname from a URL, handling www prefix normalization.
 *
 * @param urlString - The URL to extract domain from
 * @returns Domain string (e.g., "example.com")
 * @throws Error if URL is invalid
 *
 * @example
 * extractDomain("https://www.example.com/path") // returns "example.com"
 * extractDomain("https://example.com/path") // returns "example.com"
 * extractDomain("https://blog.example.com/path") // returns "blog.example.com"
 */
export function extractDomain(urlString: string): string {
  try {
    const url = new URL(urlString)
    let domain = url.hostname

    // Remove www. prefix for consistency
    if (domain.startsWith('www.')) {
      domain = domain.slice(4)
    }

    return domain
  } catch {
    throw new Error(`Invalid URL: ${urlString}`)
  }
}

/**
 * Generate a 16-character hex hash for a domain
 *
 * Uses SHA-256 hashing to ensure consistent hashes for domains.
 *
 * @param domain - The domain to hash (e.g., "example.com")
 * @returns 16-character hex hash
 *
 * @example
 * const hash = await generateDomainHash('example.com')
 * // Returns: "04a0c024a3c09f51" (16-character hex)
 */
export async function generateDomainHash(domain: string): Promise<string> {
  // Convert string to Uint8Array for hashing
  const encoder = new TextEncoder()
  const data = encoder.encode(domain.toLowerCase())

  // Generate SHA-256 hash using Web Crypto API
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)

  // Convert ArrayBuffer to hex string
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')

  // Truncate to 16 characters
  return hashHex.slice(0, 16)
}
