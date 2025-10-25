import { Hono } from 'hono'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CloudflareBindings, SecretsStoreBinding } from '../types/env'
import { healthRoutes } from './health'

describe('Health Check Endpoint', () => {
  let app: Hono<{ Bindings: CloudflareBindings }>

  beforeEach(() => {
    app = new Hono<{ Bindings: CloudflareBindings }>()
    app.route('/health', healthRoutes)
  })

  it('should return 200 with status ok', async () => {
    const mockDB = {
      prepare: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ result: 1 })
      })
    } as unknown as D1Database

    // Mock Secrets Store binding
    const mockJWTSecret: SecretsStoreBinding = {
      get: vi.fn().mockResolvedValue('test')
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
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json).toMatchObject({
      status: 'ok',
      database: 'connected'
    })
    expect(json.timestamp).toBeDefined()
    expect(typeof json.timestamp).toBe('string')
  })

  it('should return 503 when database connection fails', async () => {
    const mockDB = {
      prepare: vi.fn().mockReturnValue({
        first: vi.fn().mockRejectedValue(new Error('Connection failed'))
      })
    } as unknown as D1Database

    // Mock Secrets Store binding
    const mockJWTSecret: SecretsStoreBinding = {
      get: vi.fn().mockResolvedValue('test')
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
    const json = await res.json()

    expect(res.status).toBe(503)
    expect(json).toMatchObject({
      status: 'error',
      database: 'disconnected',
      error: 'Connection failed'
    })
  })

  it('should return 200 when database is not configured', async () => {
    // Mock Secrets Store binding
    const mockJWTSecret: SecretsStoreBinding = {
      get: vi.fn().mockResolvedValue('test')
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
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json).toMatchObject({
      status: 'ok',
      database: 'not configured'
    })
  })

  it('should include timestamp in ISO 8601 format', async () => {
    const mockDB = {
      prepare: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ result: 1 })
      })
    } as unknown as D1Database

    // Mock Secrets Store binding
    const mockJWTSecret: SecretsStoreBinding = {
      get: vi.fn().mockResolvedValue('test')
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
    const json = await res.json()

    // ISO 8601 format check
    expect(json.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
  })
})
