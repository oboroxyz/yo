import { Hono } from 'hono'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CloudflareBindings, SecretsStoreBinding } from '../types/env'
import { errorHandler } from './error-handler'

describe('Error Handler Middleware', () => {
  let app: Hono<{ Bindings: CloudflareBindings }>
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>
  let mockJWTSecret: SecretsStoreBinding

  beforeEach(() => {
    app = new Hono<{ Bindings: CloudflareBindings }>()
    errorHandler(app) // Apply error handler
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    // Mock Secrets Store binding
    mockJWTSecret = {
      get: vi.fn().mockResolvedValue('test')
    }
  })

  afterEach(() => {
    consoleErrorSpy.mockRestore()
  })

  it('should catch thrown errors and return 500', async () => {
    app.get('/test', () => {
      throw new Error('Test error')
    })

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

    expect(res.status).toBe(500)
    expect(json).toMatchObject({
      error: 'Internal Server Error',
      message: expect.any(String)
    })
  })

  it('should log error message and stack trace', async () => {
    const testError = new Error('Test error')

    app.get('/test', () => {
      throw testError
    })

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

    expect(consoleErrorSpy).toHaveBeenCalledWith(expect.stringContaining('Test error'))
    expect(consoleErrorSpy).toHaveBeenCalledWith(expect.stringContaining('Error:'))
  })

  it('should include request context in error logs', async () => {
    app.get('/test', () => {
      throw new Error('Test error')
    })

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

    expect(consoleErrorSpy).toHaveBeenCalledWith(expect.stringContaining('GET'))
    expect(consoleErrorSpy).toHaveBeenCalledWith(expect.stringContaining('/test'))
  })
})
