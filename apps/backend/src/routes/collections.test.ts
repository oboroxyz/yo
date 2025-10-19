import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Hono } from 'hono';
import { collectionRoutes } from './collections';
import type { CloudflareBindings } from '../types/env';

describe('Collection Routes', () => {
  let app: Hono<{ Bindings: CloudflareBindings }>;
  let mockEnv: CloudflareBindings;

  beforeEach(() => {
    app = new Hono<{ Bindings: CloudflareBindings }>();
    app.route('/api/collections', collectionRoutes);

    const mockDB = {
      prepare: vi.fn(),
      dump: vi.fn(),
      batch: vi.fn(),
      exec: vi.fn(),
    } as unknown as D1Database;

    mockEnv = {
      DB: mockDB,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: 'test-secret',
      ENVIRONMENT: 'development',
    };
  });

  describe('POST /api/collections', () => {
    it('should create a new collection with valid input', async () => {
      const collectionData = {
        title: 'My Web3 Resources',
        description: 'A curated list of Web3 development resources',
        slug: 'web3-resources',
        isPublic: true,
      };

      // Mock slug uniqueness check (no existing collection)
      const slugCheckStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      };

      // Mock collection insertion
      const insertStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      (mockEnv.DB.prepare as any)
        .mockReturnValueOnce(slugCheckStmt) // Slug check
        .mockReturnValueOnce(insertStmt); // Insert

      const res = await app.request(
        '/api/collections',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Address': '0x1234567890123456789012345678901234567890',
          },
          body: JSON.stringify(collectionData),
        },
        mockEnv
      );

      expect(res.status).toBe(201);

      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data).toMatchObject({
        id: expect.any(String),
        slug: 'web3-resources',
      });
    });

    it('should return 409 for duplicate slug', async () => {
      const collectionData = {
        title: 'Duplicate Collection',
        slug: 'existing-slug',
        isPublic: true,
      };

      // Mock slug uniqueness check (existing collection found)
      const slugCheckStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({
          id: 'existing-collection-id',
          slug: 'existing-slug',
        }),
      };

      (mockEnv.DB.prepare as any).mockReturnValueOnce(slugCheckStmt);

      const res = await app.request(
        '/api/collections',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Address': '0x1234567890123456789012345678901234567890',
          },
          body: JSON.stringify(collectionData),
        },
        mockEnv
      );

      expect(res.status).toBe(409);

      const json = await res.json();
      expect(json.error).toBe('Conflict');
    });

    it('should return 400 for invalid slug format', async () => {
      const collectionData = {
        title: 'Invalid Slug',
        slug: 'Invalid Slug!', // Contains spaces and special chars
        isPublic: true,
      };

      const res = await app.request(
        '/api/collections',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Address': '0x1234567890123456789012345678901234567890',
          },
          body: JSON.stringify(collectionData),
        },
        mockEnv
      );

      expect(res.status).toBe(400);
    });

    it('should return 400 for missing required fields', async () => {
      const collectionData = {
        // Missing title and slug
        isPublic: true,
      };

      const res = await app.request(
        '/api/collections',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Address': '0x1234567890123456789012345678901234567890',
          },
          body: JSON.stringify(collectionData),
        },
        mockEnv
      );

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/collections/:user/:slug', () => {
    it('should return collection with metadata and bookmark count', async () => {
      const mockCollection = {
        id: 'collection-1',
        user_address: '0x1234567890123456789012345678901234567890',
        slug: 'web3-resources',
        title: 'My Web3 Resources',
        description: 'A curated list',
        cover_image: null,
        is_public: 1,
        is_featured: 0,
        view_count: 10,
        like_count: 5,
        created_at: '2025-01-01T00:00:00.000Z',
        updated_at: '2025-01-02T00:00:00.000Z',
      };

      // Mock bookmark count query
      const countStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({ count: 15 }),
      };

      // Mock collection query
      const collectionStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(mockCollection),
      };

      (mockEnv.DB.prepare as any)
        .mockReturnValueOnce(collectionStmt) // Collection lookup
        .mockReturnValueOnce(countStmt); // Bookmark count

      const res = await app.request(
        '/api/collections/0x1234567890123456789012345678901234567890/web3-resources',
        {},
        mockEnv
      );

      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data).toMatchObject({
        id: 'collection-1',
        slug: 'web3-resources',
        title: 'My Web3 Resources',
        bookmarkCount: 15,
      });
    });

    it('should return 404 for non-existent collection', async () => {
      const collectionStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      };

      (mockEnv.DB.prepare as any).mockReturnValueOnce(collectionStmt);

      const res = await app.request(
        '/api/collections/0x1234567890123456789012345678901234567890/non-existent',
        {},
        mockEnv
      );

      expect(res.status).toBe(404);

      const json = await res.json();
      expect(json.error).toBe('Not Found');
    });
  });

  describe('POST /api/collections/:id/bookmarks', () => {
    it('should add bookmark to collection', async () => {
      const linkData = {
        bookmarkId: 'bookmark-1',
        note: 'Great resource on smart contracts',
        position: 1,
      };

      // Mock collection ownership check
      const collectionStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({
          id: 'collection-1',
          user_address: '0x1234567890123456789012345678901234567890',
        }),
      };

      // Mock link insertion
      const linkStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      // Mock collection updated_at update
      const updateStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      (mockEnv.DB.prepare as any)
        .mockReturnValueOnce(collectionStmt) // Ownership check
        .mockReturnValueOnce(linkStmt) // Link creation
        .mockReturnValueOnce(updateStmt); // Update timestamp

      const res = await app.request(
        '/api/collections/collection-1/bookmarks',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Address': '0x1234567890123456789012345678901234567890',
          },
          body: JSON.stringify(linkData),
        },
        mockEnv
      );

      expect(res.status).toBe(201);

      const json = await res.json();
      expect(json.success).toBe(true);
    });

    it('should return 403 when adding to another user collection', async () => {
      const linkData = {
        bookmarkId: 'bookmark-1',
      };

      // Mock collection ownership check (different owner)
      const collectionStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({
          id: 'collection-1',
          user_address: '0x9999999999999999999999999999999999999999', // Different owner
        }),
      };

      (mockEnv.DB.prepare as any).mockReturnValueOnce(collectionStmt);

      const res = await app.request(
        '/api/collections/collection-1/bookmarks',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Address': '0x1234567890123456789012345678901234567890',
          },
          body: JSON.stringify(linkData),
        },
        mockEnv
      );

      expect(res.status).toBe(403);

      const json = await res.json();
      expect(json.error).toBe('Forbidden');
    });

    it('should return 404 for non-existent collection', async () => {
      const linkData = {
        bookmarkId: 'bookmark-1',
      };

      const collectionStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      };

      (mockEnv.DB.prepare as any).mockReturnValueOnce(collectionStmt);

      const res = await app.request(
        '/api/collections/non-existent/bookmarks',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Address': '0x1234567890123456789012345678901234567890',
          },
          body: JSON.stringify(linkData),
        },
        mockEnv
      );

      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/collections/:id', () => {
    it('should delete collection and cascade delete bookmarks', async () => {
      // Mock collection ownership check
      const collectionStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({
          id: 'collection-1',
          user_address: '0x1234567890123456789012345678901234567890',
        }),
      };

      // Mock collection deletion
      const deleteStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      (mockEnv.DB.prepare as any)
        .mockReturnValueOnce(collectionStmt) // Ownership check
        .mockReturnValueOnce(deleteStmt); // Delete

      const res = await app.request(
        '/api/collections/collection-1',
        {
          method: 'DELETE',
          headers: {
            'X-User-Address': '0x1234567890123456789012345678901234567890',
          },
        },
        mockEnv
      );

      expect(res.status).toBe(204);
    });

    it('should return 403 when deleting another user collection', async () => {
      // Mock collection ownership check (different owner)
      const collectionStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({
          id: 'collection-1',
          user_address: '0x9999999999999999999999999999999999999999',
        }),
      };

      (mockEnv.DB.prepare as any).mockReturnValueOnce(collectionStmt);

      const res = await app.request(
        '/api/collections/collection-1',
        {
          method: 'DELETE',
          headers: {
            'X-User-Address': '0x1234567890123456789012345678901234567890',
          },
        },
        mockEnv
      );

      expect(res.status).toBe(403);
    });

    it('should return 404 for non-existent collection', async () => {
      const collectionStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      };

      (mockEnv.DB.prepare as any).mockReturnValueOnce(collectionStmt);

      const res = await app.request(
        '/api/collections/non-existent',
        {
          method: 'DELETE',
          headers: {
            'X-User-Address': '0x1234567890123456789012345678901234567890',
          },
        },
        mockEnv
      );

      expect(res.status).toBe(404);
    });
  });
});
