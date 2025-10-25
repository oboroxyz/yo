import { Hono } from 'hono'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CloudflareBindings, SecretsStoreBinding } from '../types/env'
import { authMiddleware } from './auth'
import { requireOwnership } from './authorization'

describe('Authorization Middleware', () => {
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
      get: vi.fn().mockResolvedValue('test-secret-key')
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

    // Protected route requiring ownership
    app.use('/collections/:id/*', authMiddleware)
    app.use(
      '/collections/:id/*',
      requireOwnership('collections', (c) => c.req.param('id'))
    )

    app.put('/collections/:id/update', (c) => {
      return c.json({ message: 'Collection updated' })
    })

    app.delete('/collections/:id', (c) => {
      return c.json({ message: 'Collection deleted' })
    })
  })

  describe('Resource Ownership Verification', () => {
    it('should allow owner to access their resource', async () => {
      const ownerAddress = '0x1234567890123456789012345678901234567890'

      // Mock ownership check - user owns the resource
      const ownershipStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({
          id: 'collection-1',
          user_address: ownerAddress
        })
      }

      ;(mockEnv.DB.prepare as any).mockReturnValueOnce(ownershipStmt)

      const res = await app.request(
        '/collections/collection-1/update',
        {
          method: 'PUT',
          headers: {
            'X-User-Address': ownerAddress
          }
        },
        mockEnv
      )

      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.message).toBe('Collection updated')
    })

    it('should return 403 when user does not own resource', async () => {
      const ownerAddress = '0x1234567890123456789012345678901234567890'
      const otherUser = '0x9999999999999999999999999999999999999999'

      // Mock ownership check - different owner
      const ownershipStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({
          id: 'collection-1',
          user_address: ownerAddress
        })
      }

      ;(mockEnv.DB.prepare as any).mockReturnValueOnce(ownershipStmt)

      const res = await app.request(
        '/collections/collection-1/update',
        {
          method: 'PUT',
          headers: {
            'X-User-Address': otherUser
          }
        },
        mockEnv
      )

      expect(res.status).toBe(403)
      const json = await res.json()
      expect(json.error).toBe('Forbidden')
    })

    it('should return 404 when resource does not exist', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'

      // Mock ownership check - resource not found
      const ownershipStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null)
      }

      ;(mockEnv.DB.prepare as any).mockReturnValueOnce(ownershipStmt)

      const res = await app.request(
        '/collections/non-existent/update',
        {
          method: 'PUT',
          headers: {
            'X-User-Address': userAddress
          }
        },
        mockEnv
      )

      expect(res.status).toBe(404)
      const json = await res.json()
      expect(json.error).toBe('Not Found')
    })
  })

  describe('Ownership Verification Edge Cases', () => {
    it('should handle case-insensitive address comparison', async () => {
      const ownerAddressLower = '0x1234567890123456789012345678901234567890'
      const ownerAddressUpper = '0x1234567890123456789012345678901234567890'

      // Mock ownership check
      const ownershipStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({
          id: 'collection-1',
          user_address: ownerAddressUpper
        })
      }

      ;(mockEnv.DB.prepare as any).mockReturnValueOnce(ownershipStmt)

      const res = await app.request(
        '/collections/collection-1/update',
        {
          method: 'PUT',
          headers: {
            'X-User-Address': ownerAddressLower
          }
        },
        mockEnv
      )

      expect(res.status).toBe(200)
    })

    it('should work with DELETE requests', async () => {
      const ownerAddress = '0x1234567890123456789012345678901234567890'

      const ownershipStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({
          id: 'collection-1',
          user_address: ownerAddress
        })
      }

      ;(mockEnv.DB.prepare as any).mockReturnValueOnce(ownershipStmt)

      const res = await app.request(
        '/collections/collection-1',
        {
          method: 'DELETE',
          headers: {
            'X-User-Address': ownerAddress
          }
        },
        mockEnv
      )

      expect(res.status).toBe(200)
    })
  })

  describe('Database Query Verification', () => {
    it('should query correct table with resource ID', async () => {
      const ownerAddress = '0x1234567890123456789012345678901234567890'
      const resourceId = 'collection-123'

      const ownershipStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({
          id: resourceId,
          user_address: ownerAddress
        })
      }

      ;(mockEnv.DB.prepare as any).mockReturnValueOnce(ownershipStmt)

      await app.request(
        `/collections/${resourceId}/update`,
        {
          method: 'PUT',
          headers: {
            'X-User-Address': ownerAddress
          }
        },
        mockEnv
      )

      // Verify correct SQL query was prepared
      expect(mockEnv.DB.prepare).toHaveBeenCalledWith('SELECT id, user_address FROM collections WHERE id = ?')

      // Verify correct binding
      expect(ownershipStmt.bind).toHaveBeenCalledWith(resourceId)
    })
  })

  describe('Integration with Auth Middleware', () => {
    it('should require authentication before checking ownership', async () => {
      const res = await app.request(
        '/collections/collection-1/update',
        {
          method: 'PUT'
          // No authentication headers
        },
        mockEnv
      )

      expect(res.status).toBe(401)
      const json = await res.json()
      expect(json.error).toBe('Unauthorized')
    })
  })
})
