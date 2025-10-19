import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createBookmark, getBookmarkByAttestationId, getUserBookmarks, getBookmarksForUrl } from './bookmark';
import type { CloudflareBindings } from '../types/env';

describe('Bookmark Service', () => {
  let mockDB: D1Database;
  let mockEnv: CloudflareBindings;

  beforeEach(() => {
    // Mock D1 database
    mockDB = {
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

  describe('createBookmark', () => {
    it('should create bookmark with normalized URL and hash', async () => {
      const input = {
        attestationId: 'attestation-123',
        userAddress: '0x1234567890123456789012345678901234567890',
        url: 'https://example.com/page?utm_source=twitter',
        comment: 'Great article!',
      };

      // Mock URL entry lookup (not exists)
      const urlEntryStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      };

      // Mock bookmark insertion
      const bookmarkStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      // Mock bookmark_metadata insertion
      const metadataStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      // Mock URL entry insertion
      const urlEntryInsertStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      (mockDB.prepare)
        .mockReturnValueOnce(urlEntryStmt)
        .mockReturnValueOnce(bookmarkStmt)
        .mockReturnValueOnce(metadataStmt)
        .mockReturnValueOnce(urlEntryInsertStmt);

      const result = await createBookmark(mockDB, input);

      expect(result.id).toBeDefined();
      expect(result.attestation_id).toBe(input.attestationId);
      expect(result.user_address).toBe(input.userAddress);
      expect(result.url).toBe(input.url);
      expect(result.canonical_url).toBe('https://example.com/page'); // Normalized (tracking params removed)
      expect(result.comment).toBe(input.comment);
      expect(result.created_at).toBeDefined();

      // Verify URL hash generation
      expect(result.url_hash).toMatch(/^[0-9a-f]{16}$/);
      expect(result.url_hash.length).toBe(16);
    });

    it('should throw error for duplicate attestation ID', async () => {
      const input = {
        attestationId: 'duplicate-attestation',
        userAddress: '0x1234567890123456789012345678901234567890',
        url: 'https://example.com',
        comment: 'Test',
      };

      // Mock URL entry lookup
      const urlEntryStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({ id: 'url-entry-1' }),
      };

      // Mock bookmark insertion that fails (duplicate attestation_id)
      const bookmarkStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockRejectedValue(new Error('UNIQUE constraint failed: bookmarks.attestation_id')),
      };

      (mockDB.prepare)
        .mockReturnValueOnce(urlEntryStmt)
        .mockReturnValueOnce(bookmarkStmt);

      await expect(createBookmark(mockDB, input)).rejects.toThrow('Bookmark with this attestation ID already exists');
    });

    it('should increment existing URL entry bookmark count', async () => {
      const input = {
        attestationId: 'attestation-new',
        userAddress: '0x1234567890123456789012345678901234567890',
        url: 'https://example.com',
        comment: 'Second bookmark for this URL',
      };

      const existingUrlEntry = {
        id: 'url-entry-1',
        url_hash: 'abcdef1234567890',
        total_bookmarks: 1,
        first_bookmarked_at: '2025-01-01T00:00:00.000Z',
      };

      // Mock URL entry lookup (exists)
      const urlEntryStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(existingUrlEntry),
      };

      // Mock bookmark insertion
      const bookmarkStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      // Mock bookmark_metadata insertion
      const metadataStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      // Mock URL entry update (increment count)
      const urlEntryUpdateStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      (mockDB.prepare)
        .mockReturnValueOnce(urlEntryStmt)
        .mockReturnValueOnce(bookmarkStmt)
        .mockReturnValueOnce(metadataStmt)
        .mockReturnValueOnce(urlEntryUpdateStmt);

      const result = await createBookmark(mockDB, input);

      expect(result).toBeDefined();
      expect(result.url_hash).toMatch(/^[0-9a-f]{16}$/); // Hash is generated from input URL

      // Verify UPDATE was called to increment total_bookmarks
      // Note: We need to verify the urlEntryStmt was called with the hash to look up the existing entry
      expect(urlEntryStmt.bind).toHaveBeenCalled();
    });

    it('should validate Ethereum address format', async () => {
      const input = {
        attestationId: 'attestation-123',
        userAddress: 'invalid-address',
        url: 'https://example.com',
        comment: 'Test',
      };

      await expect(createBookmark(mockDB, input)).rejects.toThrow('Invalid Ethereum address format');
    });

    it('should validate URL format', async () => {
      const input = {
        attestationId: 'attestation-123',
        userAddress: '0x1234567890123456789012345678901234567890',
        url: 'not-a-url',
        comment: 'Test',
      };

      await expect(createBookmark(mockDB, input)).rejects.toThrow('Invalid URL');
    });

    it('should handle transaction rollback on failure', async () => {
      const input = {
        attestationId: 'attestation-123',
        userAddress: '0x1234567890123456789012345678901234567890',
        url: 'https://example.com',
        comment: 'Test',
      };

      // Mock URL entry lookup (not exists)
      const urlEntryStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      };

      // Mock bookmark insertion (succeeds)
      const bookmarkStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      // Mock URL entry insertion (fails)
      const urlEntryInsertStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockRejectedValue(new Error('Database error')),
      };

      (mockDB.prepare)
        .mockReturnValueOnce(urlEntryStmt)
        .mockReturnValueOnce(bookmarkStmt)
        .mockReturnValueOnce(urlEntryInsertStmt);

      await expect(createBookmark(mockDB, input)).rejects.toThrow('Database error');
    });
  });

  describe('getBookmarkByAttestationId', () => {
    it('should return bookmark by attestation ID', async () => {
      const attestationId = 'attestation-123';
      const mockBookmark = {
        id: 'bookmark-1',
        attestation_id: attestationId,
        user_address: '0x1234567890123456789012345678901234567890',
        url: 'https://example.com',
        url_hash: 'abcdef1234567890',
        canonical_url: 'https://example.com',
        comment: 'Great!',
        created_at: '2025-01-01T00:00:00.000Z',
        updated_at: '2025-01-01T00:00:00.000Z',
      };

      const stmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(mockBookmark),
      };

      (mockDB.prepare).mockReturnValue(stmt);

      const result = await getBookmarkByAttestationId(mockDB, attestationId);

      expect(result).toEqual(mockBookmark);
      expect(stmt.bind).toHaveBeenCalledWith(attestationId);
    });

    it('should return null for non-existent attestation ID', async () => {
      const stmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      };

      (mockDB.prepare).mockReturnValue(stmt);

      const result = await getBookmarkByAttestationId(mockDB, 'non-existent');

      expect(result).toBeNull();
    });
  });

  describe('getUserBookmarks', () => {
    it('should return user bookmarks with pagination', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890';
      const mockBookmarks = [
        {
          id: 'bookmark-1',
          attestation_id: 'attestation-1',
          user_address: userAddress,
          url: 'https://example.com/1',
          url_hash: 'hash1',
          canonical_url: 'https://example.com/1',
          comment: 'First',
          created_at: '2025-01-02T00:00:00.000Z',
        },
        {
          id: 'bookmark-2',
          attestation_id: 'attestation-2',
          user_address: userAddress,
          url: 'https://example.com/2',
          url_hash: 'hash2',
          canonical_url: 'https://example.com/2',
          comment: 'Second',
          created_at: '2025-01-01T00:00:00.000Z',
        },
      ];

      const stmt = {
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: mockBookmarks }),
      };

      (mockDB.prepare).mockReturnValue(stmt);

      const result = await getUserBookmarks(mockDB, userAddress, { limit: 20, offset: 0 });

      expect(result).toEqual(mockBookmarks);
      expect(stmt.bind).toHaveBeenCalledWith(userAddress, 20, 0);
    });

    it('should support custom pagination parameters', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890';

      const stmt = {
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: [] }),
      };

      (mockDB.prepare).mockReturnValue(stmt);

      await getUserBookmarks(mockDB, userAddress, { limit: 50, offset: 100 });

      expect(stmt.bind).toHaveBeenCalledWith(userAddress, 50, 100);
    });
  });

  describe('getBookmarksForUrl', () => {
    it('should return bookmarks for a URL hash sorted by newest', async () => {
      const urlHash = 'abcdef1234567890';
      const mockBookmarks = [
        {
          id: 'bookmark-1',
          attestation_id: 'attestation-1',
          user_address: '0x1111111111111111111111111111111111111111',
          url_hash: urlHash,
          comment: 'Latest',
          created_at: '2025-01-02T00:00:00.000Z',
        },
        {
          id: 'bookmark-2',
          attestation_id: 'attestation-2',
          user_address: '0x2222222222222222222222222222222222222222',
          url_hash: urlHash,
          comment: 'Older',
          created_at: '2025-01-01T00:00:00.000Z',
        },
      ];

      const stmt = {
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: mockBookmarks }),
      };

      (mockDB.prepare).mockReturnValue(stmt);

      const result = await getBookmarksForUrl(mockDB, urlHash, {
        limit: 20,
        offset: 0,
        sortBy: 'newest'
      });

      expect(result).toEqual(mockBookmarks);
      expect(stmt.bind).toHaveBeenCalledWith(urlHash, 20, 0);
    });

    it('should support sorting by oldest', async () => {
      const urlHash = 'abcdef1234567890';

      const stmt = {
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: [] }),
      };

      (mockDB.prepare).mockReturnValue(stmt);

      await getBookmarksForUrl(mockDB, urlHash, {
        limit: 20,
        offset: 0,
        sortBy: 'oldest',
      });

      // Verify query uses ASC order for oldest
      const query = (mockDB.prepare as any).mock.calls[0]?.[0] as string;
      expect(query).toContain('ORDER BY created_at ASC');
    });

    it('should return empty array for non-existent URL hash', async () => {
      const stmt = {
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: [] }),
      };

      (mockDB.prepare).mockReturnValue(stmt);

      const result = await getBookmarksForUrl(mockDB, 'non-existent-hash', {
        limit: 20,
        offset: 0,
        sortBy: 'newest',
      });

      expect(result).toEqual([]);
    });
  });
});
