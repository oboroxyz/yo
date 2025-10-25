/**
 * Domain API Routes
 *
 * Handles domain listing and URL entry endpoints for domains.
 */

import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { getDomainByHash, getPopularDomains, getUrlsForDomain } from '../services/domain'
import type { CloudflareBindings } from '../types/env'
import { formatError, formatSuccess } from '../utils/response'

/**
 * Query parameter schema for domain URLs listing
 */
const DomainUrlsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

/**
 * Query parameter schema for popular domains listing
 */
const PopularDomainsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

export const domainRoutes = new Hono<{ Bindings: CloudflareBindings }>()

/**
 * GET /api/domains/:hash
 *
 * Get domain details by hash (public endpoint)
 *
 * Path parameters:
 * - hash: 16-character hex hash of the domain
 *
 * Returns domain metadata and statistics
 */
domainRoutes.get('/:hash', async (c) => {
  const domainHash = c.req.param('hash')

  // Validate hash format
  if (!/^[a-f0-9]{16}$/.test(domainHash)) {
    return c.json(formatError('Invalid domain hash format', 400), 400)
  }

  try {
    const domain = await getDomainByHash(c.env.DB, domainHash)

    if (!domain) {
      return c.json(formatError('Domain not found', 404), 404)
    }

    return c.json(formatSuccess(domain))
  } catch (error) {
    console.error('Error fetching domain:', error)
    return c.json(formatError('Failed to fetch domain', 500), 500)
  }
})

/**
 * GET /api/domains/:hash/urls
 *
 * Get all URLs for a specific domain (public endpoint)
 *
 * Path parameters:
 * - hash: 16-character hex hash of the domain
 *
 * Query parameters:
 * - limit (default 20): Number of results per page
 * - offset (default 0): Number of results to skip
 *
 * Returns paginated list of URL entries for the domain
 */
domainRoutes.get('/:hash/urls', zValidator('query', DomainUrlsQuerySchema), async (c) => {
  const domainHash = c.req.param('hash')
  const { limit, offset } = c.req.valid('query')

  // Validate hash format
  if (!/^[a-f0-9]{16}$/.test(domainHash)) {
    return c.json(formatError('Invalid domain hash format', 400), 400)
  }

  try {
    // Verify domain exists
    const domain = await getDomainByHash(c.env.DB, domainHash)
    if (!domain) {
      return c.json(formatError('Domain not found', 404), 404)
    }

    const urls = await getUrlsForDomain(c.env.DB, domainHash, { limit, offset })

    return c.json(
      formatSuccess({
        data: urls,
        pagination: {
          limit,
          offset,
          total: domain.total_urls
        }
      })
    )
  } catch (error) {
    console.error('Error fetching domain URLs:', error)
    return c.json(formatError('Failed to fetch domain URLs', 500), 500)
  }
})

/**
 * GET /api/domains
 *
 * Get popular domains (public endpoint)
 *
 * Query parameters:
 * - limit (default 20): Number of results per page
 * - offset (default 0): Number of results to skip
 *
 * Returns paginated list of domains sorted by popularity (total_clips DESC)
 */
domainRoutes.get('/', zValidator('query', PopularDomainsQuerySchema), async (c) => {
  const { limit, offset } = c.req.valid('query')

  try {
    const domains = await getPopularDomains(c.env.DB, { limit, offset })

    // Get total count for pagination
    const totalResult = await c.env.DB.prepare('SELECT COUNT(*) as count FROM url_domains')
      .first<{ count: number }>()

    return c.json(
      formatSuccess({
        data: domains,
        pagination: {
          limit,
          offset,
          total: totalResult?.count || 0
        }
      })
    )
  } catch (error) {
    console.error('Error fetching popular domains:', error)
    return c.json(formatError('Failed to fetch domains', 500), 500)
  }
})
