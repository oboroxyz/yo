import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { healthRoutes } from './health';
import type { CloudflareBindings } from '../types/env';

describe('Health Check Endpoint', () => {
  let app: Hono<{ Bindings: CloudflareBindings }>;

  beforeEach(() => {
    app = new Hono<{ Bindings: CloudflareBindings }>();
    app.route('/health', healthRoutes);
  });

  it('should return 200 with status ok', async () => {
    const mockDB = {
      prepare: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ result: 1 }),
      }),
    } as unknown as D1Database;

    const mockEnv: CloudflareBindings = {
      DB: mockDB,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: 'test',
      ENVIRONMENT: 'development',
    };

    const res = await app.request('/health', {}, mockEnv);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toMatchObject({
      status: 'ok',
      database: 'connected',
    });
    expect(json.timestamp).toBeDefined();
    expect(typeof json.timestamp).toBe('string');
  });

  it('should return 503 when database connection fails', async () => {
    const mockDB = {
      prepare: vi.fn().mockReturnValue({
        first: vi.fn().mockRejectedValue(new Error('Connection failed')),
      }),
    } as unknown as D1Database;

    const mockEnv: CloudflareBindings = {
      DB: mockDB,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: 'test',
      ENVIRONMENT: 'development',
    };

    const res = await app.request('/health', {}, mockEnv);
    const json = await res.json();

    expect(res.status).toBe(503);
    expect(json).toMatchObject({
      status: 'error',
      database: 'disconnected',
      error: 'Connection failed',
    });
  });

  it('should return 200 when database is not configured', async () => {
    const mockEnv: CloudflareBindings = {
      DB: undefined as unknown as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: 'test',
      ENVIRONMENT: 'development',
    };

    const res = await app.request('/health', {}, mockEnv);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toMatchObject({
      status: 'ok',
      database: 'not configured',
    });
  });

  it('should include timestamp in ISO 8601 format', async () => {
    const mockDB = {
      prepare: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue({ result: 1 }),
      }),
    } as unknown as D1Database;

    const mockEnv: CloudflareBindings = {
      DB: mockDB,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: 'test',
      ENVIRONMENT: 'development',
    };

    const res = await app.request('/health', {}, mockEnv);
    const json = await res.json();

    // ISO 8601 format check
    expect(json.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });
});
