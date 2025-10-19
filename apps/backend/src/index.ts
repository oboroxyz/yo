import { Hono } from 'hono';
import { corsMiddleware } from './middleware/cors';
import { errorHandler } from './middleware/error-handler';
import { logger } from './middleware/logger';
import { healthRoutes } from './routes/health';
import { webhookRoutes } from './routes/webhook';
import { bookmarkRoutes } from './routes/bookmarks';
import { collectionRoutes } from './routes/collections';
import type { CloudflareBindings } from './types/env';

/**
 * Main Hono application with typed Cloudflare Workers environment bindings
 */
const app = new Hono<{ Bindings: CloudflareBindings }>();

// Global middleware
app.use('*', corsMiddleware());
app.use('*', logger());

// Error handler
errorHandler(app);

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
 * Health check routes
 */
app.route('/health', healthRoutes);

/**
 * Webhook routes (EAS integration)
 */
app.route('/webhook', webhookRoutes);

/**
 * Bookmark API routes
 */
app.route('/api/bookmarks', bookmarkRoutes);

/**
 * Collection API routes
 */
app.route('/api/collections', collectionRoutes);

export default app;
