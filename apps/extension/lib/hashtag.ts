/**
 * Hashtag extraction and processing utilities
 *
 * Follows X (Twitter) hashtag format rules:
 * - Alphanumeric characters (a-z, A-Z, 0-9)
 * - Underscores (_)
 * - Unicode characters (Japanese, emojis, etc.)
 * - No hyphens, spaces, or special characters
 * - 1-30 characters per tag
 * - Case-insensitive (normalized to lowercase)
 */

/**
 * Hashtag regex pattern (X/Twitter compliant)
 * Matches: #tag, #Tag123, #hello_world, #日本語, #🚀crypto
 * Does not match: #hello-world, #test.tag, # (empty)
 */
const HASHTAG_REGEX = /#([a-zA-Z0-9_\u0080-\uFFFF]{1,30})/g

/**
 * Extract hashtags from text
 *
 * @param text - Input text (e.g., comment)
 * @returns Array of normalized tags (lowercase, duplicates removed)
 *
 * @example
 * extractHashtags("Check out #web3 and #Web3!")
 * // Returns: ["web3"]
 *
 * extractHashtags("#crypto #blockchain #defi")
 * // Returns: ["crypto", "blockchain", "defi"]
 */
export function extractHashtags(text: string): string[] {
  if (!text || typeof text !== 'string') {
    return []
  }

  // Find all hashtag matches
  const matches = text.matchAll(HASHTAG_REGEX)

  // Extract and normalize tags
  const tags = Array.from(matches, (m) => normalizeTag(m[1]))

  // Remove duplicates (case-insensitive)
  return [...new Set(tags)]
}

/**
 * Normalize a tag (lowercase, trim)
 *
 * @param tag - Tag string
 * @returns Normalized tag
 *
 * @example
 * normalizeTag("Web3") // Returns: "web3"
 * normalizeTag("  Hello  ") // Returns: "hello"
 */
export function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase()
}

/**
 * Validate if a tag is valid
 *
 * @param tag - Tag string
 * @returns True if valid
 *
 * @example
 * isValidTag("web3") // Returns: true
 * isValidTag("hello-world") // Returns: false
 * isValidTag("") // Returns: false
 */
export function isValidTag(tag: string): boolean {
  if (!tag || typeof tag !== 'string') {
    return false
  }

  const normalized = tag.trim()

  // Must be 1-30 characters
  if (normalized.length < 1 || normalized.length > 30) {
    return false
  }

  // Must match allowed characters (without # prefix)
  const pattern = /^[a-zA-Z0-9_\u0080-\uFFFF]+$/
  return pattern.test(normalized)
}

/**
 * Merge multiple tag arrays with deduplication and limit
 *
 * Priority: Earlier arrays have higher priority when limit is exceeded
 *
 * @param tagArrays - Arrays of tags to merge
 * @param maxTags - Maximum number of tags (default: 5)
 * @returns Merged and deduplicated tag array
 *
 * @example
 * mergeTags(["base", "crypto"], ["web3", "Crypto"], 5)
 * // Returns: ["base", "crypto", "web3"] (crypto deduplicated, case-insensitive)
 *
 * mergeTags(["a", "b", "c"], ["d", "e", "f"], 4)
 * // Returns: ["a", "b", "c", "d"] (limited to 4)
 */
export function mergeTags(...tagArrays: string[][]): string[]
export function mergeTags(maxTags: number, ...tagArrays: string[][]): string[]
export function mergeTags(...args: (number | string[])[]): string[] {
  // Handle overloaded signatures
  let maxTags = 5
  let tagArrays: string[][] = []

  if (typeof args[0] === 'number') {
    maxTags = args[0]
    tagArrays = args.slice(1) as string[][]
  } else {
    tagArrays = args as string[][]
  }

  // Flatten all arrays
  const allTags = tagArrays.flat()

  // Normalize all tags
  const normalized = allTags.map(normalizeTag)

  // Remove duplicates while preserving order (first occurrence wins)
  const unique: string[] = []
  const seen = new Set<string>()

  for (const tag of normalized) {
    if (tag && !seen.has(tag)) {
      unique.push(tag)
      seen.add(tag)
    }
  }

  // Limit to maxTags
  return unique.slice(0, maxTags)
}
