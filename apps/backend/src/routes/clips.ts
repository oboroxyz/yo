/**
 * Clip API Routes
 *
 * Handles clip listing and URL entry endpoints.
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { CloudflareBindings } from '../types/env';
import { getUserClips, getClipsForUrl } from '../services/clip';
import { formatSuccess, formatError } from '../utils/response';

/**
 * Query parameter schema for clip listing
 */
const ClipListQuerySchema = z.object({
  userAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

/**
 * Query parameter schema for URL entry clips
 */
const UrlEntryClipsQuerySchema = z.object({
  sortBy: z.enum(['newest', 'oldest', 'popular']).default('newest'),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const clipRoutes = new Hono<{ Bindings: CloudflareBindings }>();

/**
 * GET /api/clips
 *
 * Returns user clips with pagination.
 * Query parameters: userAddress (required), limit (default 20), offset (default 0)
 */
clipRoutes.get(
  '/',
  zValidator('query', ClipListQuerySchema),
  async (c) => {
    const { userAddress, limit, offset } = c.req.valid('query');

    try {
      const clips = await getUserClips(c.env.DB, userAddress, { limit, offset });

      return c.json(formatSuccess(clips));
    } catch (error) {
      console.error('Error fetching user clips:', error);
      return c.json(formatError('Failed to fetch clips', 500), 500);
    }
  }
);

/**
 * GET /api/entries/:hash
 *
 * Returns URL entry metadata by hash.
 */
clipRoutes.get('/entries/:hash', async (c) => {
  const urlHash = c.req.param('hash');

  try {
    const urlEntry = await c.env.DB
      .prepare('SELECT * FROM url_entries WHERE url_hash = ?')
      .bind(urlHash)
      .first();

    if (!urlEntry) {
      return c.json(formatError('URL entry not found', 404), 404);
    }

    return c.json(formatSuccess(urlEntry));
  } catch (error) {
    console.error('Error fetching URL entry:', error);
    return c.json(formatError('Failed to fetch URL entry', 500), 500);
  }
});

/**
 * GET /api/entries/:hash/clips
 *
 * Returns clips for a specific URL with sorting and pagination.
 * Query parameters: sortBy (newest/oldest/popular), limit, offset
 */
clipRoutes.get(
  '/entries/:hash/clips',
  zValidator('query', UrlEntryClipsQuerySchema),
  async (c) => {
    const urlHash = c.req.param('hash');
    const { sortBy, limit, offset } = c.req.valid('query');

    try {
      const clips = await getClipsForUrl(c.env.DB, urlHash, {
        sortBy,
        limit,
        offset,
      });

      return c.json(formatSuccess(clips));
    } catch (error) {
      console.error('Error fetching clips for URL:', error);
      return c.json(formatError('Failed to fetch clips', 500), 500);
    }
  }
);
