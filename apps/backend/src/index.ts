import { Hono } from 'hono'
import { corsMiddleware } from './middleware/cors'
import { errorHandler } from './middleware/error-handler'
import { logger } from './middleware/logger'
import { rateLimitMiddleware } from './middleware/rate-limit'
import { clipRoutes } from './routes/clips'
import { collectionRoutes } from './routes/collections'
import { domainRoutes } from './routes/domains'
import { ensRoutes } from './routes/ens'
import { healthRoutes } from './routes/health'
import { tagRoutes } from './routes/tags'
import { webhookRoutes } from './routes/webhook'
import type { CloudflareBindings } from './types/env'

/**
 * Main Hono application with typed Cloudflare Workers environment bindings
 */
const app = new Hono<{ Bindings: CloudflareBindings }>()

// Global middleware
app.use('*', corsMiddleware())
app.use('*', logger())

// Rate limiting for API routes (must come after auth for user tracking)
// Note: Rate limiting requires userAddress in context, which is set by authMiddleware
// For public routes, rate limiting will be skipped (no userAddress)
app.use('/api/*', rateLimitMiddleware())

// Error handler
errorHandler(app)

/**
 * Root endpoint - returns basic API information
 */
app.get('/', (c) => {
  return c.json({
    name: 'yo! API',
    version: '1.0.0',
    environment: c.env.ENVIRONMENT || 'development'
  })
})

/**
 * Health check routes
 */
app.route('/health', healthRoutes)

/**
 * Webhook routes (EAS integration)
 */
app.route('/webhook', webhookRoutes)

/**
 * Clip API routes
 */
app.route('/api/clips', clipRoutes)

/**
 * Domain API routes
 */
app.route('/api/domains', domainRoutes)

/**
 * Collection API routes
 */
app.route('/api/collections', collectionRoutes)

/**
 * Tag API routes
 */
app.route('/api/tags', tagRoutes)

/**
 * ENS API routes
 */
app.route('/api/ens', ensRoutes)

export default app
