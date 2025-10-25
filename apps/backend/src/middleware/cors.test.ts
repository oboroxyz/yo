import { Hono } from 'hono'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CloudflareBindings, SecretsStoreBinding } from '../types/env'
import { corsMiddleware } from './cors'

describe('CORS Middleware', () => {
  let app: Hono<{ Bindings: CloudflareBindings }>
  let mockEnv: CloudflareBindings

  beforeEach(() => {
    app = new Hono<{ Bindings: CloudflareBindings }>()
    app.use('*', corsMiddleware())
    app.get('/test', (c) => c.json({ success: true }))

    // Mock Secrets Store binding
    const mockJWTSecret: SecretsStoreBinding = {
      get: vi.fn().mockResolvedValue('test')
    }

    mockEnv = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: mockJWTSecret,
      ENVIRONMENT: 'development',
      EAS_GRAPHQL_URL: 'https://test.graphql.url',
      CLIP_SCHEMA_ID: '0xtest'
    }
  })

  it('should add Access-Control-Allow-Origin header', async () => {
    const res = await app.request('/test', {}, mockEnv)

    expect(res.headers.get('Access-Control-Allow-Origin')).toBeDefined()
  })

  it('should allow chrome-extension origins', async () => {
    const res = await app.request(
      '/test',
      {
        headers: {
          Origin: 'chrome-extension://abcdefghijklmnop'
        }
      },
      mockEnv
    )

    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('chrome-extension://abcdefghijklmnop')
  })

  it('should handle preflight OPTIONS requests', async () => {
    const res = await app.request(
      '/test',
      {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://example.com',
          'Access-Control-Request-Method': 'POST'
        }
      },
      mockEnv
    )

    expect(res.status).toBe(204)
    expect(res.headers.get('Access-Control-Allow-Methods')).toBeDefined()
  })

  it('should allow Authorization header', async () => {
    const res = await app.request(
      '/test',
      {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://example.com',
          'Access-Control-Request-Headers': 'authorization'
        }
      },
      mockEnv
    )

    const allowedHeaders = res.headers.get('Access-Control-Allow-Headers')
    expect(allowedHeaders).toContain('Authorization')
  })

  it('should allow X-User-Address header', async () => {
    const res = await app.request(
      '/test',
      {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://example.com',
          'Access-Control-Request-Headers': 'x-user-address'
        }
      },
      mockEnv
    )

    const allowedHeaders = res.headers.get('Access-Control-Allow-Headers')
    expect(allowedHeaders).toContain('X-User-Address')
  })

  it('should not block request processing', async () => {
    const res = await app.request('/test', {}, mockEnv)
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json).toEqual({ success: true })
  })

  it('should allow configured origins', async () => {
    const res = await app.request(
      '/test',
      {
        headers: {
          Origin: 'https://yo-box.app'
        }
      },
      mockEnv
    )

    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://yo-box.app')
  })
})
