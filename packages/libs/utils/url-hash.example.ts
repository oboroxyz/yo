/**
 * Example: How to use URL hashing utilities in the extension frontend
 *
 * This file demonstrates how to generate URL hashes and navigate to entry pages.
 */

import { extractDomain, generateDomainHash, generateUrlHash } from '@yo-box/libs/utils/url-hash'

// Example 1: Generate URL hash for navigation
async function navigateToEntryPage(url: string) {
  try {
    // Generate hash from URL
    const urlHash = await generateUrlHash(url)

    // Navigate to entries page
    window.open(`/e/${urlHash}`, '_blank')

    console.log(`Navigating to: /e/${urlHash}`)
  } catch (error) {
    console.error('Failed to generate URL hash:', error)
  }
}

// Example 2: Generate hash for API calls
async function fetchEntryClips(url: string) {
  try {
    const urlHash = await generateUrlHash(url)

    const response = await fetch(`/api/clips/entries/${urlHash}`)
    const data = await response.json()

    return data
  } catch (error) {
    console.error('Failed to fetch entry clips:', error)
    return null
  }
}

// Example 3: Extract domain and generate domain hash
async function processDomain(url: string) {
  try {
    const domain = extractDomain(url)
    const domainHash = await generateDomainHash(domain)

    console.log('Domain:', domain)
    console.log('Domain Hash:', domainHash)

    return { domain, domainHash }
  } catch (error) {
    console.error('Failed to process domain:', error)
    return null
  }
}

// Example 4: Usage in React component
export function ExampleComponent() {
  const handleViewEntries = async (url: string) => {
    const hash = await generateUrlHash(url)
    // Navigate to /e/[hash] page
    window.location.href = `/e/${hash}`
  }

  return (
    <button onClick={() => handleViewEntries('https://example.com')}>
      View all clips for this URL
    </button>
  )
}

// Example 5: Normalize URLs before comparison
import { normalizeUrl } from '@yo-box/libs/utils/url-normalization'

function normalizeAndHash(url: string) {
  try {
    // Step 1: Normalize (removes tracking params, sorts query params, etc.)
    const normalized = normalizeUrl(url)
    console.log('Normalized URL:', normalized)

    // Step 2: Generate hash
    const hash = await generateUrlHash(url)
    console.log('URL Hash:', hash)

    return { normalized, hash }
  } catch (error) {
    console.error('Failed to normalize URL:', error)
    return null
  }
}

// Example URLs and their expected hashes:
const examples = [
  {
    original: 'https://example.com/page?utm_source=twitter',
    normalized: 'https://example.com/page',
    hash: '45716cd4cabb4cbc' // Example hash
  },
  {
    original: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&utm_campaign=share',
    normalized: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
    hash: 'abc123def456' // Example hash
  },
  {
    original: 'https://twitter.com/user/status/123',
    normalized: 'https://x.com/user/status/123',
    hash: 'xyz789uvw012' // Example hash
  }
]
