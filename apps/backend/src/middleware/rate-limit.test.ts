import { Hono } from 'hono'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CloudflareBindings, SecretsStoreBinding } from '../types/env'
import { rateLimitMiddleware } from './rate-limit'

describe('Rate Limit Middleware', () => {
  let app: Hono<{ Bindings: CloudflareBindings }>
  let mockEnv: CloudflareBindings
  let mockKV: Map<string, string>

  beforeEach(() => {
    app = new Hono<{ Bindings: CloudflareBindings }>()
    mockKV = new Map()

    const mockDB = {
      prepare: vi.fn(),
      dump: vi.fn(),
      batch: vi.fn(),
      exec: vi.fn()
    } as unknown as D1Database

    // Mock KV with in-memory Map
    const mockKVNamespace = {
      get: vi.fn(async (key: string) => {
        return mockKV.get(key) || null
      }),
      put: vi.fn(async (key: string, value: string) => {
        mockKV.set(key, value)
      }),
      delete: vi.fn(async (key: string) => {
        mockKV.delete(key)
      }),
      list: vi.fn(),
      getWithMetadata: vi.fn()
    } as unknown as KVNamespace

    // Mock Secrets Store binding
    const mockJWTSecret: SecretsStoreBinding = {
      get: vi.fn().mockResolvedValue('test-secret-key')
    }

    mockEnv = {
      DB: mockDB,
      KV: mockKVNamespace,
      AI: {} as Ai,
      JWT_SECRET: mockJWTSecret,
      ENVIRONMENT: 'development',
      EAS_GRAPHQL_URL: 'https://test.graphql.url',
      CLIP_SCHEMA_ID: '0xtest'
    }

    // Mock auth middleware to set userAddress from header
    app.use('/api/*', async (c, next) => {
      const userAddress = c.req.header('X-User-Address')
      if (userAddress) {
        c.set('userAddress', userAddress.toLowerCase())
      }
      await next()
    })

    // Apply rate limit middleware (100 requests per 15 minutes)
    app.use('/api/*', rateLimitMiddleware({ requests: 100, windowMs: 15 * 60 * 1000 }))
    app.get('/api/test', (c) => c.json({ message: 'Success' }))
  })

  describe('Request Tracking', () => {
    it('should allow first request', async () => {
      const res = await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': '0x1234567890123456789012345678901234567890'
          }
        },
        mockEnv
      )

      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.message).toBe('Success')
    })

    it('should track requests per user in KV', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'

      await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': userAddress
          }
        },
        mockEnv
      )

      // Verify KV was called
      expect(mockEnv.KV.get).toHaveBeenCalledWith(`rate_limit:${userAddress}`)
      expect(mockEnv.KV.put).toHaveBeenCalled()
    })

    it('should allow multiple requests within limit', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'

      // Make 10 requests
      for (let i = 0; i < 10; i++) {
        const res = await app.request(
          '/api/test',
          {
            headers: {
              'X-User-Address': userAddress
            }
          },
          mockEnv
        )

        expect(res.status).toBe(200)
      }
    })
  })

  describe('Rate Limit Enforcement', () => {
    it('should return 429 when limit exceeded', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'

      // Make 100 requests (at limit)
      for (let i = 0; i < 100; i++) {
        await app.request(
          '/api/test',
          {
            headers: {
              'X-User-Address': userAddress
            }
          },
          mockEnv
        )
      }

      // 101st request should be rate limited
      const res = await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': userAddress
          }
        },
        mockEnv
      )

      expect(res.status).toBe(429)
      const json = await res.json()
      expect(json.error).toBe('Too Many Requests')
    })

    it('should enforce rate limit per user', async () => {
      const user1 = '0x1234567890123456789012345678901234567890'
      const user2 = '0x9999999999999999999999999999999999999999'

      // User 1 makes 100 requests
      for (let i = 0; i < 100; i++) {
        await app.request(
          '/api/test',
          {
            headers: {
              'X-User-Address': user1
            }
          },
          mockEnv
        )
      }

      // User 1's 101st request should be blocked
      const res1 = await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': user1
          }
        },
        mockEnv
      )
      expect(res1.status).toBe(429)

      // User 2's first request should succeed
      const res2 = await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': user2
          }
        },
        mockEnv
      )
      expect(res2.status).toBe(200)
    })
  })

  describe('Sliding Window Algorithm', () => {
    it('should only count requests within time window', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'
      const now = Date.now()

      // Mock old requests (outside 15-minute window)
      const oldRequests = [now - 20 * 60 * 1000, now - 16 * 60 * 1000] // 20 and 16 minutes ago
      mockKV.set(`rate_limit:${userAddress}`, JSON.stringify(oldRequests))

      // New request should succeed (old requests don't count)
      const res = await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': userAddress
          }
        },
        mockEnv
      )

      expect(res.status).toBe(200)
    })

    it('should include recent requests in count', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'
      const now = Date.now()

      // Mock 99 recent requests (within window)
      const recentRequests = Array.from({ length: 99 }, (_, i) => now - i * 1000)
      mockKV.set(`rate_limit:${userAddress}`, JSON.stringify(recentRequests))

      // 100th request should succeed
      const res1 = await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': userAddress
          }
        },
        mockEnv
      )
      expect(res1.status).toBe(200)

      // 101st request should be blocked
      const res2 = await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': userAddress
          }
        },
        mockEnv
      )
      expect(res2.status).toBe(429)
    })
  })

  describe('Response Headers', () => {
    it('should include rate limit headers in response', async () => {
      const res = await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': '0x1234567890123456789012345678901234567890'
          }
        },
        mockEnv
      )

      expect(res.headers.get('X-RateLimit-Limit')).toBe('100')
      expect(res.headers.get('X-RateLimit-Remaining')).toBeDefined()
      expect(res.headers.get('X-RateLimit-Reset')).toBeDefined()
    })

    it('should show decreasing remaining count', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'

      // First request
      const res1 = await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': userAddress
          }
        },
        mockEnv
      )
      expect(res1.headers.get('X-RateLimit-Remaining')).toBe('99')

      // Second request
      const res2 = await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': userAddress
          }
        },
        mockEnv
      )
      expect(res2.headers.get('X-RateLimit-Remaining')).toBe('98')
    })

    it('should show 0 remaining when limit exceeded', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'

      // Make 100 requests
      for (let i = 0; i < 100; i++) {
        await app.request(
          '/api/test',
          {
            headers: {
              'X-User-Address': userAddress
            }
          },
          mockEnv
        )
      }

      // 101st request
      const res = await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': userAddress
          }
        },
        mockEnv
      )

      expect(res.headers.get('X-RateLimit-Remaining')).toBe('0')
    })

    it('should include retry-after header when rate limited', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'

      // Exceed limit
      for (let i = 0; i < 100; i++) {
        await app.request(
          '/api/test',
          {
            headers: {
              'X-User-Address': userAddress
            }
          },
          mockEnv
        )
      }

      const res = await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': userAddress
          }
        },
        mockEnv
      )

      expect(res.status).toBe(429)
      expect(res.headers.get('Retry-After')).toBeDefined()
    })
  })

  describe('Edge Cases', () => {
    it('should skip rate limiting when user address is missing', async () => {
      const res = await app.request('/api/test', {}, mockEnv)

      // Should allow through (rate limiting skipped, no auth middleware in this test)
      expect(res.status).toBe(200)
    })

    it('should handle KV read failures gracefully', async () => {
      // Mock KV.get to throw error
      vi.spyOn(mockEnv.KV, 'get').mockRejectedValueOnce(new Error('KV unavailable'))

      const res = await app.request(
        '/api/test',
        {
          headers: {
            'X-User-Address': '0x1234567890123456789012345678901234567890'
          }
        },
        mockEnv
      )

      // Should allow request through on KV failure (fail-open)
      expect(res.status).toBe(200)
    })
  })
})
