import { Hono } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CloudflareBindings, SecretsStoreBinding } from '../types/env'
import { logger } from './logger'

describe('Logger Middleware', () => {
  let app: Hono<{ Bindings: CloudflareBindings }>
  let consoleSpy: ReturnType<typeof vi.spyOn>
  let mockJWTSecret: SecretsStoreBinding

  beforeEach(() => {
    app = new Hono<{ Bindings: CloudflareBindings }>()
    consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

    // Mock Secrets Store binding
    mockJWTSecret = {
      get: vi.fn().mockResolvedValue('test')
    }
  })

  afterEach(() => {
    consoleSpy.mockRestore()
  })

  it('should log request method and path', async () => {
    app.use('*', logger())
    app.get('/test', (c) => c.text('OK'))

    const mockEnv: CloudflareBindings = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: mockJWTSecret,
      ENVIRONMENT: 'development',
      EAS_GRAPHQL_URL: 'https://test.graphql.url',
      CLIP_SCHEMA_ID: '0xtest'
    }

    await app.request('/test', {}, mockEnv)

    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('GET'))
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('/test'))
  })

  it('should log response status code', async () => {
    app.use('*', logger())
    app.get('/test', (c) => c.text('OK', 201))

    const mockEnv: CloudflareBindings = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: mockJWTSecret,
      ENVIRONMENT: 'development',
      EAS_GRAPHQL_URL: 'https://test.graphql.url',
      CLIP_SCHEMA_ID: '0xtest'
    }

    await app.request('/test', {}, mockEnv)

    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('201'))
  })

  it('should log response time in milliseconds', async () => {
    app.use('*', logger())
    app.get('/test', (c) => c.text('OK'))

    const mockEnv: CloudflareBindings = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: mockJWTSecret,
      ENVIRONMENT: 'development',
      EAS_GRAPHQL_URL: 'https://test.graphql.url',
      CLIP_SCHEMA_ID: '0xtest'
    }

    await app.request('/test', {}, mockEnv)

    expect(consoleSpy).toHaveBeenCalledWith(expect.stringMatching(/\d+ms/))
  })

  it('should not block request processing', async () => {
    app.use('*', logger())
    app.get('/test', (c) => c.json({ success: true }))

    const mockEnv: CloudflareBindings = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: mockJWTSecret,
      ENVIRONMENT: 'development',
      EAS_GRAPHQL_URL: 'https://test.graphql.url',
      CLIP_SCHEMA_ID: '0xtest'
    }

    const res = await app.request('/test', {}, mockEnv)
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json).toEqual({ success: true })
  })
})
