/**
 * URL Normalization Service
 *
 * Provides URL normalization, tracking parameter removal, and domain-specific rules
 * to ensure consistent URL hashing and deduplication.
 *
 * Platform-agnostic: Works in both browser and Node.js/Bun environments
 */

/**
 * Tracking parameters to remove from URLs
 */
const TRACKING_PARAMS = [
  // Google Analytics
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  // Facebook
  'fbclid',
  // Google Ads
  'gclid',
  // Microsoft
  'msclkid',
  // Twitter
  'twclid',
  // Other common tracking
  'ref',
  'ref_src',
  '_ga',
]

/**
 * Validate if URL uses HTTP or HTTPS protocol
 */
export function isValidUrl(urlString: string): boolean {
  try {
    const url = new URL(urlString)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Remove tracking parameters from URL
 */
export function removeTrackingParams(urlString: string): string {
  const url = new URL(urlString)

  // Remove each tracking parameter
  for (const param of TRACKING_PARAMS) {
    url.searchParams.delete(param)
  }

  return url.toString()
}

/**
 * Sort query parameters alphabetically
 */
export function sortQueryParams(urlString: string): string {
  const url = new URL(urlString)

  // Get all params as array of [key, value]
  const params = Array.from(url.searchParams.entries())

  // Sort alphabetically by key
  params.sort((a, b) => a[0].localeCompare(b[0]))

  // Clear and rebuild search params
  url.search = ''
  for (const [key, value] of params) {
    url.searchParams.append(key, value)
  }

  return url.toString()
}

/**
 * Normalize trailing slashes
 * - Remove from non-root paths
 * - Preserve for root path
 */
export function normalizeTrailingSlash(urlString: string): string {
  const url = new URL(urlString)

  // Root path should always have trailing slash
  if (url.pathname === '' || url.pathname === '/') {
    url.pathname = '/'
    return url.toString()
  }

  // Remove trailing slash from non-root paths
  if (url.pathname.endsWith('/')) {
    url.pathname = url.pathname.slice(0, -1)
  }

  return url.toString()
}

/**
 * Apply domain-specific normalization rules
 */
export function applyDomainRules(urlString: string): string {
  const url = new URL(urlString)
  let hostname = url.hostname
  let pathname = url.pathname

  // Twitter/X normalization
  if (hostname === 'twitter.com' || hostname === 'mobile.twitter.com' || hostname === 'www.twitter.com') {
    hostname = 'x.com'
  }

  // YouTube normalization
  if (hostname === 'youtu.be') {
    // Convert youtu.be/VIDEO_ID to youtube.com/watch?v=VIDEO_ID
    hostname = 'youtube.com'
    const videoId = pathname.slice(1) // Remove leading slash
    pathname = '/watch'
    url.searchParams.set('v', videoId)
  } else if (hostname === 'm.youtube.com' || hostname === 'www.youtube.com') {
    hostname = 'youtube.com'
  }

  // GitHub normalization
  if (hostname === 'www.github.com') {
    hostname = 'github.com'
  }

  // Rebuild URL with normalized hostname and pathname
  url.hostname = hostname
  url.pathname = pathname

  return url.toString()
}

/**
 * Remove fragment (hash) from URL
 */
export function removeFragment(urlString: string): string {
  const url = new URL(urlString)
  url.hash = ''
  return url.toString()
}

/**
 * Normalize URL using all normalization rules
 *
 * Steps:
 * 1. Validate HTTP/HTTPS protocol
 * 2. Apply domain-specific rules
 * 3. Remove tracking parameters
 * 4. Sort query parameters alphabetically
 * 5. Remove fragments
 * 6. Normalize trailing slashes
 *
 * @throws Error if URL is invalid or uses non-HTTP(S) protocol
 */
export function normalizeUrl(urlString: string): string {
  // Validate URL
  if (!isValidUrl(urlString)) {
    throw new Error(`Invalid URL or unsupported protocol: ${urlString}`)
  }

  // Apply normalization steps
  let normalized = urlString
  normalized = applyDomainRules(normalized)
  normalized = removeTrackingParams(normalized)
  normalized = sortQueryParams(normalized)
  normalized = removeFragment(normalized)
  normalized = normalizeTrailingSlash(normalized)

  return normalized
}
