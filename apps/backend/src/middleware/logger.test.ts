import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Hono } from 'hono';
import { logger } from './logger';
import type { CloudflareBindings } from '../types/env';

describe('Logger Middleware', () => {
  let app: Hono<{ Bindings: CloudflareBindings }>;
  let consoleSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    app = new Hono<{ Bindings: CloudflareBindings }>();
    consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleSpy.mockRestore();
  });

  it('should log request method and path', async () => {
    app.use('*', logger());
    app.get('/test', (c) => c.text('OK'));

    const mockEnv: CloudflareBindings = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: 'test',
      ENVIRONMENT: 'development',
    };

    await app.request('/test', {}, mockEnv);

    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('GET'),
    );
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('/test'),
    );
  });

  it('should log response status code', async () => {
    app.use('*', logger());
    app.get('/test', (c) => c.text('OK', 201));

    const mockEnv: CloudflareBindings = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: 'test',
      ENVIRONMENT: 'development',
    };

    await app.request('/test', {}, mockEnv);

    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('201'),
    );
  });

  it('should log response time in milliseconds', async () => {
    app.use('*', logger());
    app.get('/test', (c) => c.text('OK'));

    const mockEnv: CloudflareBindings = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: 'test',
      ENVIRONMENT: 'development',
    };

    await app.request('/test', {}, mockEnv);

    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\d+ms/),
    );
  });

  it('should not block request processing', async () => {
    app.use('*', logger());
    app.get('/test', (c) => c.json({ success: true }));

    const mockEnv: CloudflareBindings = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: 'test',
      ENVIRONMENT: 'development',
    };

    const res = await app.request('/test', {}, mockEnv);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ success: true });
  });
});
