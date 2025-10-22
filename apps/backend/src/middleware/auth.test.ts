import { Hono } from 'hono'
import { sign } from 'hono/jwt'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CloudflareBindings, SecretsStoreBinding } from '../types/env'
import { authMiddleware } from './auth'

const TEST_JWT_SECRET = 'test-secret-key'

describe('Authentication Middleware', () => {
  let app: Hono<{ Bindings: CloudflareBindings }>
  let mockEnv: CloudflareBindings

  beforeEach(() => {
    app = new Hono<{ Bindings: CloudflareBindings }>()

    const mockDB = {
      prepare: vi.fn(),
      dump: vi.fn(),
      batch: vi.fn(),
      exec: vi.fn()
    } as unknown as D1Database

    // Mock Secrets Store binding
    const mockJWTSecret: SecretsStoreBinding = {
      get: vi.fn().mockResolvedValue(TEST_JWT_SECRET)
    }

    mockEnv = {
      DB: mockDB,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: mockJWTSecret,
      ENVIRONMENT: 'development',
      EAS_GRAPHQL_URL: 'https://test.graphql.url',
      CLIP_SCHEMA_ID: '0xtest'
    }

    // Protected route using auth middleware
    app.use('/protected/*', authMiddleware)
    app.get('/protected/resource', (c) => {
      const userAddress = c.get('userAddress')
      return c.json({ message: 'Protected resource', userAddress })
    })
  })

  describe('JWT Token Authentication', () => {
    it('should authenticate valid JWT token', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'

      // Create valid JWT token
      const token = await sign(
        { address: userAddress, exp: Math.floor(Date.now() / 1000) + 3600 },
        TEST_JWT_SECRET
      )

      const res = await app.request(
        '/protected/resource',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        },
        mockEnv
      )

      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.userAddress).toBe(userAddress)
    })

    it('should reject expired JWT token', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'

      // Create expired token
      const token = await sign(
        { address: userAddress, exp: Math.floor(Date.now() / 1000) - 3600 },
        TEST_JWT_SECRET
      )

      const res = await app.request(
        '/protected/resource',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        },
        mockEnv
      )

      expect(res.status).toBe(401)
      const json = await res.json()
      expect(json.error).toBeDefined()
    })

    it('should reject invalid JWT token', async () => {
      const res = await app.request(
        '/protected/resource',
        {
          headers: {
            Authorization: 'Bearer invalid-token'
          }
        },
        mockEnv
      )

      expect(res.status).toBe(401)
      const json = await res.json()
      expect(json.error).toBeDefined()
    })

    it('should reject JWT token with wrong secret', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'

      // Create token with wrong secret
      const token = await sign(
        { address: userAddress, exp: Math.floor(Date.now() / 1000) + 3600 },
        'wrong-secret'
      )

      const res = await app.request(
        '/protected/resource',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        },
        mockEnv
      )

      expect(res.status).toBe(401)
    })
  })

  describe('X-User-Address Fallback (Development)', () => {
    it('should accept valid X-User-Address header', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'

      const res = await app.request(
        '/protected/resource',
        {
          headers: {
            'X-User-Address': userAddress
          }
        },
        mockEnv
      )

      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.userAddress).toBe(userAddress)
    })

    it('should reject invalid Ethereum address format', async () => {
      const res = await app.request(
        '/protected/resource',
        {
          headers: {
            'X-User-Address': 'invalid-address'
          }
        },
        mockEnv
      )

      expect(res.status).toBe(400)
      const json = await res.json()
      expect(json.error).toBe('Bad Request')
    })

    it('should reject address without 0x prefix', async () => {
      const res = await app.request(
        '/protected/resource',
        {
          headers: {
            'X-User-Address': '1234567890123456789012345678901234567890'
          }
        },
        mockEnv
      )

      expect(res.status).toBe(400)
    })

    it('should reject address with incorrect length', async () => {
      const res = await app.request(
        '/protected/resource',
        {
          headers: {
            'X-User-Address': '0x1234'
          }
        },
        mockEnv
      )

      expect(res.status).toBe(400)
    })
  })

  describe('Authentication Failures', () => {
    it('should return 401 when no authentication provided', async () => {
      const res = await app.request('/protected/resource', {}, mockEnv)

      expect(res.status).toBe(401)
      const json = await res.json()
      expect(json.error).toBe('Unauthorized')
    })

    it('should return 401 for malformed Authorization header', async () => {
      const res = await app.request(
        '/protected/resource',
        {
          headers: {
            Authorization: 'NotBearer token'
          }
        },
        mockEnv
      )

      expect(res.status).toBe(401)
    })
  })

  describe('Token Payload Extraction', () => {
    it('should extract user address from token payload', async () => {
      const userAddress = '0xAbCdEf1234567890123456789012345678901234'

      const token = await sign(
        { address: userAddress, exp: Math.floor(Date.now() / 1000) + 3600 },
        TEST_JWT_SECRET
      )

      const res = await app.request(
        '/protected/resource',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        },
        mockEnv
      )

      expect(res.status).toBe(200)
      const json = await res.json()
      // Should normalize to lowercase
      expect(json.userAddress).toBe(userAddress.toLowerCase())
    })

    it('should handle token with additional claims', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'

      const token = await sign(
        {
          address: userAddress,
          name: 'Test User',
          role: 'user',
          exp: Math.floor(Date.now() / 1000) + 3600
        },
        TEST_JWT_SECRET
      )

      const res = await app.request(
        '/protected/resource',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        },
        mockEnv
      )

      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.userAddress).toBe(userAddress)
    })
  })
})
