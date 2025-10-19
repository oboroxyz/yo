import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Hono } from 'hono';
import { errorHandler } from './error-handler';
import type { CloudflareBindings } from '../types/env';

describe('Error Handler Middleware', () => {
  let app: Hono<{ Bindings: CloudflareBindings }>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    app = new Hono<{ Bindings: CloudflareBindings }>();
    errorHandler(app); // Apply error handler
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('should catch thrown errors and return 500', async () => {
    app.get('/test', () => {
      throw new Error('Test error');
    });

    const mockEnv: CloudflareBindings = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: 'test',
      ENVIRONMENT: 'development',
    };

    const res = await app.request('/test', {}, mockEnv);
    const json = await res.json();

    expect(res.status).toBe(500);
    expect(json).toMatchObject({
      error: 'Internal Server Error',
      message: expect.any(String),
    });
  });

  it('should log error message and stack trace', async () => {
    const testError = new Error('Test error');

    app.get('/test', () => {
      throw testError;
    });

    const mockEnv: CloudflareBindings = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: 'test',
      ENVIRONMENT: 'development',
    };

    await app.request('/test', {}, mockEnv);

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Test error'),
    );
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Error:'),
    );
  });

  it('should include request context in error logs', async () => {
    app.get('/test', () => {
      throw new Error('Test error');
    });

    const mockEnv: CloudflareBindings = {
      DB: {} as D1Database,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: 'test',
      ENVIRONMENT: 'development',
    };

    await app.request('/test', {}, mockEnv);

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('GET'),
    );
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('/test'),
    );
  });
});
