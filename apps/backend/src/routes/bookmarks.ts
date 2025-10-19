/**
 * Bookmark API Routes
 *
 * Handles bookmark listing and URL entry endpoints.
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { CloudflareBindings } from '../types/env';
import { getUserBookmarks, getBookmarksForUrl } from '../services/bookmark';
import { formatSuccess, formatError } from '../utils/response';

/**
 * Query parameter schema for bookmark listing
 */
const BookmarkListQuerySchema = z.object({
  userAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

/**
 * Query parameter schema for URL entry bookmarks
 */
const UrlEntryBookmarksQuerySchema = z.object({
  sortBy: z.enum(['newest', 'oldest', 'popular']).default('newest'),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const bookmarkRoutes = new Hono<{ Bindings: CloudflareBindings }>();

/**
 * GET /api/bookmarks
 *
 * Returns user bookmarks with pagination.
 * Query parameters: userAddress (required), limit (default 20), offset (default 0)
 */
bookmarkRoutes.get(
  '/',
  zValidator('query', BookmarkListQuerySchema),
  async (c) => {
    const { userAddress, limit, offset } = c.req.valid('query');

    try {
      const bookmarks = await getUserBookmarks(c.env.DB, userAddress, { limit, offset });

      return c.json(formatSuccess(bookmarks));
    } catch (error) {
      console.error('Error fetching user bookmarks:', error);
      return c.json(formatError('Failed to fetch bookmarks', 500), 500);
    }
  }
);

/**
 * GET /api/entries/:hash
 *
 * Returns URL entry metadata by hash.
 */
bookmarkRoutes.get('/entries/:hash', async (c) => {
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
 * GET /api/entries/:hash/bookmarks
 *
 * Returns bookmarks for a specific URL with sorting and pagination.
 * Query parameters: sortBy (newest/oldest/popular), limit, offset
 */
bookmarkRoutes.get(
  '/entries/:hash/bookmarks',
  zValidator('query', UrlEntryBookmarksQuerySchema),
  async (c) => {
    const urlHash = c.req.param('hash');
    const { sortBy, limit, offset } = c.req.valid('query');

    try {
      const bookmarks = await getBookmarksForUrl(c.env.DB, urlHash, {
        sortBy,
        limit,
        offset,
      });

      return c.json(formatSuccess(bookmarks));
    } catch (error) {
      console.error('Error fetching bookmarks for URL:', error);
      return c.json(formatError('Failed to fetch bookmarks', 500), 500);
    }
  }
);
