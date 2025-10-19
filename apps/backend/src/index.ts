import { Hono } from 'hono';
import type { CloudflareBindings } from './types/env';

/**
 * Main Hono application with typed Cloudflare Workers environment bindings
 */
const app = new Hono<{ Bindings: CloudflareBindings }>();

/**
 * Root endpoint - returns basic API information
 */
app.get('/', (c) => {
  return c.json({
    name: 'yo! API',
    version: '1.0.0',
    environment: c.env.ENVIRONMENT || 'development',
  });
});

/**
 * Health check endpoint - verifies database connectivity
 */
app.get('/health', async (c) => {
  try {
    // Test database connection if available
    if (c.env.DB) {
      await c.env.DB.prepare('SELECT 1').first();
    }

    return c.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: c.env.DB ? 'connected' : 'not configured',
    });
  } catch (error) {
    return c.json(
      {
        status: 'error',
        timestamp: new Date().toISOString(),
        database: 'disconnected',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      503
    );
  }
});

export default app;
