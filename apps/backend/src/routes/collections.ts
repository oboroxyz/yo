/**
 * Collection API Routes
 *
 * Handles collection creation, retrieval, bookmark linking, and deletion.
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { CloudflareBindings } from '../types/env';
import { formatSuccess, formatError } from '../utils/response';
import { randomUUID } from 'node:crypto';

/**
 * Schema for creating a new collection
 */
const CreateCollectionSchema = z.object({
  title: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  isPublic: z.boolean().default(true),
});

/**
 * Schema for adding a bookmark to a collection
 */
const AddBookmarkSchema = z.object({
  bookmarkId: z.string().min(1),
  note: z.string().max(500).optional(),
  position: z.number().int().min(0).optional(),
});

/**
 * Middleware to extract user address from X-User-Address header
 * Note: In production, this should be replaced with JWT authentication
 */
function getUserAddress(c: any): string | null {
  return c.req.header('X-User-Address') || null;
}

export const collectionRoutes = new Hono<{ Bindings: CloudflareBindings }>();

/**
 * POST /api/collections
 *
 * Creates a new collection for the authenticated user.
 */
collectionRoutes.post(
  '/',
  zValidator('json', CreateCollectionSchema),
  async (c) => {
    const userAddress = getUserAddress(c);
    if (!userAddress) {
      return c.json(formatError('Authentication required', 401), 401);
    }

    const { title, description, slug, isPublic } = c.req.valid('json');

    try {
      // Check if slug already exists for this user
      const existingCollection = await c.env.DB.prepare(
        'SELECT id, slug FROM collections WHERE user_address = ? AND slug = ?'
      )
        .bind(userAddress, slug)
        .first();

      if (existingCollection) {
        return c.json(
          formatError('Collection with this slug already exists', 409),
          409
        );
      }

      // Create new collection
      const collectionId = randomUUID();
      const now = new Date().toISOString();

      await c.env.DB.prepare(
        `INSERT INTO collections (
          id, user_address, slug, title, description,
          is_public, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          collectionId,
          userAddress,
          slug,
          title,
          description || null,
          isPublic ? 1 : 0,
          now,
          now
        )
        .run();

      return c.json(
        formatSuccess({
          id: collectionId,
          slug,
        }),
        201
      );
    } catch (error) {
      console.error('Error creating collection:', error);
      return c.json(formatError('Failed to create collection', 500), 500);
    }
  }
);

/**
 * GET /api/collections/:user/:slug
 *
 * Retrieves a collection by user address and slug with bookmark count.
 */
collectionRoutes.get('/:user/:slug', async (c) => {
  const userAddress = c.req.param('user');
  const slug = c.req.param('slug');

  try {
    // Get collection
    const collection = await c.env.DB.prepare(
      'SELECT * FROM collections WHERE user_address = ? AND slug = ?'
    )
      .bind(userAddress, slug)
      .first();

    if (!collection) {
      return c.json(formatError('Collection not found', 404), 404);
    }

    // Get bookmark count
    const countResult = await c.env.DB.prepare(
      'SELECT COUNT(*) as count FROM collection_bookmarks WHERE collection_id = ?'
    )
      .bind(collection.id)
      .first<{ count: number }>();

    const bookmarkCount = countResult?.count || 0;

    return c.json(
      formatSuccess({
        ...collection,
        bookmarkCount,
      })
    );
  } catch (error) {
    console.error('Error fetching collection:', error);
    return c.json(formatError('Failed to fetch collection', 500), 500);
  }
});

/**
 * POST /api/collections/:id/bookmarks
 *
 * Adds a bookmark to a collection with optional note and position.
 */
collectionRoutes.post(
  '/:id/bookmarks',
  zValidator('json', AddBookmarkSchema),
  async (c) => {
    const userAddress = getUserAddress(c);
    if (!userAddress) {
      return c.json(formatError('Authentication required', 401), 401);
    }

    const collectionId = c.req.param('id');
    const { bookmarkId, note, position } = c.req.valid('json');

    try {
      // Check collection exists and user is owner
      const collection = await c.env.DB.prepare(
        'SELECT id, user_address FROM collections WHERE id = ?'
      )
        .bind(collectionId)
        .first<{ id: string; user_address: string }>();

      if (!collection) {
        return c.json(formatError('Collection not found', 404), 404);
      }

      if (collection.user_address !== userAddress) {
        return c.json(
          formatError('You do not have permission to modify this collection', 403),
          403
        );
      }

      // Add bookmark to collection
      const now = new Date().toISOString();

      await c.env.DB.prepare(
        `INSERT INTO collection_bookmarks (
          collection_id, bookmark_id, note, position, added_at
        ) VALUES (?, ?, ?, ?, ?)`
      )
        .bind(collectionId, bookmarkId, note || null, position || null, now)
        .run();

      // Update collection's updated_at timestamp
      await c.env.DB.prepare(
        'UPDATE collections SET updated_at = ? WHERE id = ?'
      )
        .bind(now, collectionId)
        .run();

      return c.json(formatSuccess({ message: 'Bookmark added to collection' }), 201);
    } catch (error) {
      console.error('Error adding bookmark to collection:', error);
      return c.json(
        formatError('Failed to add bookmark to collection', 500),
        500
      );
    }
  }
);

/**
 * DELETE /api/collections/:id
 *
 * Deletes a collection. CASCADE DELETE handles collection_bookmarks entries.
 */
collectionRoutes.delete('/:id', async (c) => {
  const userAddress = getUserAddress(c);
  if (!userAddress) {
    return c.json(formatError('Authentication required', 401), 401);
  }

  const collectionId = c.req.param('id');

  try {
    // Check collection exists and user is owner
    const collection = await c.env.DB.prepare(
      'SELECT id, user_address FROM collections WHERE id = ?'
    )
      .bind(collectionId)
      .first<{ id: string; user_address: string }>();

    if (!collection) {
      return c.json(formatError('Collection not found', 404), 404);
    }

    if (collection.user_address !== userAddress) {
      return c.json(
        formatError('You do not have permission to delete this collection', 403),
        403
      );
    }

    // Delete collection (CASCADE will delete collection_bookmarks)
    await c.env.DB.prepare('DELETE FROM collections WHERE id = ?')
      .bind(collectionId)
      .run();

    return c.body(null, 204);
  } catch (error) {
    console.error('Error deleting collection:', error);
    return c.json(formatError('Failed to delete collection', 500), 500);
  }
});
