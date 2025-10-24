/**
 * URL Hash Tests
 *
 * Verifies URL hashing works correctly across different environments
 */

import { describe, expect, it } from 'bun:test'
import { extractDomain, generateDomainHash, generateUrlHash } from './url-hash'

describe('URL Hash Service', () => {
  it('should generate consistent 16-character hash', async () => {
    const url = 'https://example.com/page'
    const hash = await generateUrlHash(url)

    expect(hash).toHaveLength(16)
    expect(hash).toMatch(/^[a-f0-9]{16}$/)
  })

  it('should generate same hash for URLs with different tracking params', async () => {
    const url1 = 'https://example.com/page?utm_source=twitter'
    const url2 = 'https://example.com/page?utm_campaign=summer'
    const url3 = 'https://example.com/page'

    const hash1 = await generateUrlHash(url1)
    const hash2 = await generateUrlHash(url2)
    const hash3 = await generateUrlHash(url3)

    expect(hash1).toBe(hash2)
    expect(hash2).toBe(hash3)
  })

  it('should normalize twitter.com to x.com', async () => {
    const twitterUrl = 'https://twitter.com/user/status/123'
    const xUrl = 'https://x.com/user/status/123'

    const hash1 = await generateUrlHash(twitterUrl)
    const hash2 = await generateUrlHash(xUrl)

    expect(hash1).toBe(hash2)
  })

  it('should normalize YouTube URLs', async () => {
    const shortUrl = 'https://youtu.be/dQw4w9WgXcQ'
    const longUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'

    const hash1 = await generateUrlHash(shortUrl)
    const hash2 = await generateUrlHash(longUrl)

    expect(hash1).toBe(hash2)
  })

  it('should extract domain correctly', () => {
    expect(extractDomain('https://www.example.com/path')).toBe('example.com')
    expect(extractDomain('https://example.com/path')).toBe('example.com')
    expect(extractDomain('https://blog.example.com/path')).toBe('blog.example.com')
  })

  it('should generate consistent domain hash', async () => {
    const domain = 'example.com'
    const hash = await generateDomainHash(domain)

    expect(hash).toHaveLength(16)
    expect(hash).toMatch(/^[a-f0-9]{16}$/)
  })

  it('should handle URLs with fragments', async () => {
    const url1 = 'https://example.com/page#section1'
    const url2 = 'https://example.com/page#section2'
    const url3 = 'https://example.com/page'

    const hash1 = await generateUrlHash(url1)
    const hash2 = await generateUrlHash(url2)
    const hash3 = await generateUrlHash(url3)

    expect(hash1).toBe(hash2)
    expect(hash2).toBe(hash3)
  })

  it('should throw error for invalid URLs', async () => {
    expect(generateUrlHash('not-a-url')).rejects.toThrow()
    expect(generateUrlHash('ftp://example.com')).rejects.toThrow()
  })
})
