import { describe, expect, it, vi } from 'vitest'
import app from './index'
import type { CloudflareBindings, SecretsStoreBinding } from './types/env'

describe('Hono Application Setup', () => {
  it('should create Hono application instance', () => {
    expect(app).toBeDefined()
  })

  it('should respond to root path with API information', async () => {
    // Mock Secrets Store binding
    const mockJWTSecret: SecretsStoreBinding = {
      get: vi.fn().mockResolvedValue('test-secret')
    }

    const mockEnv: CloudflareBindings = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: mockJWTSecret,
      ENVIRONMENT: 'development',
      EAS_GRAPHQL_URL: 'https://test.graphql.url',
      CLIP_SCHEMA_ID: '0xtest'
    }

    const res = await app.request('/', {}, mockEnv)
    expect(res.status).toBe(200)

    const json = await res.json()
    expect(json).toMatchObject({
      name: 'yo! API',
      version: '1.0.0',
      environment: 'development'
    })
  })

  it('should have typed environment bindings available', async () => {
    // Mock Secrets Store binding
    const mockJWTSecret: SecretsStoreBinding = {
      get: vi.fn().mockResolvedValue('test-secret')
    }

    const mockEnv: CloudflareBindings = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: mockJWTSecret,
      ENVIRONMENT: 'production',
      EAS_GRAPHQL_URL: 'https://test.graphql.url',
      CLIP_SCHEMA_ID: '0xtest'
    }

    const res = await app.request('/', {}, mockEnv)
    expect(res).toBeDefined()

    const json = await res.json()
    expect(json.environment).toBe('production')
  })

  describe('Health Check Endpoint', () => {
    it('should return 200 when database is not configured', async () => {
      // Mock Secrets Store binding
      const mockJWTSecret: SecretsStoreBinding = {
        get: vi.fn().mockResolvedValue('test-secret')
      }

      const mockEnv: CloudflareBindings = {
        DB: undefined as unknown as D1Database,
        KV: {} as KVNamespace,
        AI: {} as Ai,
        JWT_SECRET: mockJWTSecret,
        ENVIRONMENT: 'development',
        EAS_GRAPHQL_URL: 'https://test.graphql.url',
        CLIP_SCHEMA_ID: '0xtest'
      }

      const res = await app.request('/health', {}, mockEnv)
      expect(res.status).toBe(200)

      const json = await res.json()
      expect(json).toMatchObject({
        status: 'ok',
        database: 'not configured'
      })
      expect(json.timestamp).toBeDefined()
    })

    it('should return 200 when database connection succeeds', async () => {
      const mockDB = {
        prepare: vi.fn().mockReturnValue({
          first: vi.fn().mockResolvedValue({ result: 1 })
        })
      } as unknown as D1Database

      // Mock Secrets Store binding
      const mockJWTSecret: SecretsStoreBinding = {
        get: vi.fn().mockResolvedValue('test-secret')
      }

      const mockEnv: CloudflareBindings = {
        DB: mockDB,
        KV: {} as KVNamespace,
        AI: {} as Ai,
        JWT_SECRET: mockJWTSecret,
        ENVIRONMENT: 'development',
        EAS_GRAPHQL_URL: 'https://test.graphql.url',
        CLIP_SCHEMA_ID: '0xtest'
      }

      const res = await app.request('/health', {}, mockEnv)
      expect(res.status).toBe(200)

      const json = await res.json()
      expect(json).toMatchObject({
        status: 'ok',
        database: 'connected'
      })
      expect(mockDB.prepare).toHaveBeenCalledWith('SELECT 1')
    })

    it('should return 503 when database connection fails', async () => {
      const mockDB = {
        prepare: vi.fn().mockReturnValue({
          first: vi.fn().mockRejectedValue(new Error('Connection failed'))
        })
      } as unknown as D1Database

      // Mock Secrets Store binding
      const mockJWTSecret: SecretsStoreBinding = {
        get: vi.fn().mockResolvedValue('test-secret')
      }

      const mockEnv: CloudflareBindings = {
        DB: mockDB,
        KV: {} as KVNamespace,
        AI: {} as Ai,
        JWT_SECRET: mockJWTSecret,
        ENVIRONMENT: 'development',
        EAS_GRAPHQL_URL: 'https://test.graphql.url',
        CLIP_SCHEMA_ID: '0xtest'
      }

      const res = await app.request('/health', {}, mockEnv)
      expect(res.status).toBe(503)

      const json = await res.json()
      expect(json).toMatchObject({
        status: 'error',
        database: 'disconnected',
        error: 'Connection failed'
      })
    })
  })
})
