import { Hono } from 'hono';
import type { CloudflareBindings } from '../types/env';

/**
 * Health check routes
 */
export const healthRoutes = new Hono<{ Bindings: CloudflareBindings }>();

/**
 * GET /health - Health check endpoint with database connectivity test
 */
healthRoutes.get('/', async (c) => {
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
