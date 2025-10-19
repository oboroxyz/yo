import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Hono } from 'hono';
import { bookmarkRoutes } from './bookmarks';
import type { CloudflareBindings } from '../types/env';

describe('Bookmark Routes', () => {
  let app: Hono<{ Bindings: CloudflareBindings }>;
  let mockEnv: CloudflareBindings;

  beforeEach(() => {
    app = new Hono<{ Bindings: CloudflareBindings }>();
    app.route('/api/bookmarks', bookmarkRoutes);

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

  describe('GET /api/bookmarks', () => {
    it('should return user bookmarks with default pagination', async () => {
      const mockBookmarks = [
        {
          id: 'bookmark-1',
          attestation_id: 'att-1',
          user_address: '0x1234567890123456789012345678901234567890',
          url: 'https://example.com/1',
          url_hash: 'hash1',
          canonical_url: 'https://example.com/1',
          comment: 'Great!',
          created_at: '2025-01-02T00:00:00.000Z',
          updated_at: '2025-01-02T00:00:00.000Z',
        },
      ];

      const stmt = {
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: mockBookmarks }),
      };

      (mockEnv.DB.prepare as any).mockReturnValue(stmt);

      const res = await app.request(
        '/api/bookmarks?userAddress=0x1234567890123456789012345678901234567890',
        {},
        mockEnv
      );

      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data).toEqual(mockBookmarks);
    });

    it('should support custom pagination parameters', async () => {
      const stmt = {
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: [] }),
      };

      (mockEnv.DB.prepare as any).mockReturnValue(stmt);

      await app.request(
        '/api/bookmarks?userAddress=0x1234567890123456789012345678901234567890&limit=50&offset=100',
        {},
        mockEnv
      );

      expect(stmt.bind).toHaveBeenCalledWith(
        '0x1234567890123456789012345678901234567890',
        50,
        100
      );
    });

    it('should return 400 for missing userAddress', async () => {
      const res = await app.request('/api/bookmarks', {}, mockEnv);

      expect(res.status).toBe(400);

      const json = await res.json();
      expect(json.error).toBeDefined();
    });

    it('should return 400 for invalid limit', async () => {
      const res = await app.request(
        '/api/bookmarks?userAddress=0x1234567890123456789012345678901234567890&limit=999',
        {},
        mockEnv
      );

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/entries/:hash', () => {
    it('should return URL entry metadata', async () => {
      const mockUrlEntry = {
        id: 'entry-1',
        url: 'https://example.com',
        url_hash: 'abcdef1234567890',
        normalized_url: 'https://example.com',
        total_bookmarks: 5,
        first_bookmarked_at: '2025-01-01T00:00:00.000Z',
        last_bookmarked_at: '2025-01-02T00:00:00.000Z',
      };

      const stmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(mockUrlEntry),
      };

      (mockEnv.DB.prepare as any).mockReturnValue(stmt);

      const res = await app.request('/api/bookmarks/entries/abcdef1234567890', {}, mockEnv);

      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data).toEqual(mockUrlEntry);
    });

    it('should return 404 for non-existent URL entry', async () => {
      const stmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      };

      (mockEnv.DB.prepare as any).mockReturnValue(stmt);

      const res = await app.request('/api/bookmarks/entries/nonexistent', {}, mockEnv);

      expect(res.status).toBe(404);

      const json = await res.json();
      expect(json.error).toBe('Not Found');
    });
  });

  describe('GET /api/entries/:hash/bookmarks', () => {
    it('should return bookmarks for URL with default sorting', async () => {
      const mockBookmarks = [
        {
          id: 'bookmark-1',
          url_hash: 'abcdef1234567890',
          user_address: '0x1111111111111111111111111111111111111111',
          comment: 'Latest',
          created_at: '2025-01-02T00:00:00.000Z',
        },
        {
          id: 'bookmark-2',
          url_hash: 'abcdef1234567890',
          user_address: '0x2222222222222222222222222222222222222222',
          comment: 'Older',
          created_at: '2025-01-01T00:00:00.000Z',
        },
      ];

      const stmt = {
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: mockBookmarks }),
      };

      (mockEnv.DB.prepare as any).mockReturnValue(stmt);

      const res = await app.request('/api/bookmarks/entries/abcdef1234567890/bookmarks', {}, mockEnv);

      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data).toEqual(mockBookmarks);
    });

    it('should support oldest sorting', async () => {
      const stmt = {
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: [] }),
      };

      (mockEnv.DB.prepare as any).mockReturnValue(stmt);

      await app.request('/api/bookmarks/entries/abcdef1234567890/bookmarks?sortBy=oldest', {}, mockEnv);

      const query = (mockEnv.DB.prepare as any).mock.calls[0]?.[0] as string;
      expect(query).toContain('ORDER BY created_at ASC');
    });

    it('should support custom pagination', async () => {
      const stmt = {
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: [] }),
      };

      (mockEnv.DB.prepare as any).mockReturnValue(stmt);

      await app.request(
        '/api/bookmarks/entries/abcdef1234567890/bookmarks?limit=10&offset=20',
        {},
        mockEnv
      );

      expect(stmt.bind).toHaveBeenCalledWith('abcdef1234567890', 10, 20);
    });
  });
});
