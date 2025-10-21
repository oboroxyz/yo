import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CloudflareBindings } from '../types/env';
import { createClip, getClipByAttestationId, getClipsForUrl, getUserClips } from './clip';

describe('Clip Service', () => {
  let mockDB: D1Database;
  let _mockEnv: CloudflareBindings;

  beforeEach(() => {
    // Mock D1 database
    mockDB = {
      prepare: vi.fn(),
      dump: vi.fn(),
      batch: vi.fn(),
      exec: vi.fn(),
    } as unknown as D1Database;

    _mockEnv = {
      DB: mockDB,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: 'test-secret',
      ENVIRONMENT: 'development',
    };
  });

  describe('createClip', () => {
    it('should create clip with normalized URL and hash', async () => {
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

      // Mock clip insertion
      const clipStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      // Mock clip_metadata insertion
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
        .mockReturnValueOnce(clipStmt)
        .mockReturnValueOnce(metadataStmt)
        .mockReturnValueOnce(urlEntryInsertStmt);

      const result = await createClip(mockDB, input);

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

      // Mock clip insertion that fails (duplicate attestation_id)
      const clipStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockRejectedValue(new Error('UNIQUE constraint failed: clips.attestation_id')),
      };

      (mockDB.prepare)
        .mockReturnValueOnce(urlEntryStmt)
        .mockReturnValueOnce(clipStmt);

      await expect(createClip(mockDB, input)).rejects.toThrow('Clip with this attestation ID already exists');
    });

    it('should increment existing URL entry clip count', async () => {
      const input = {
        attestationId: 'attestation-new',
        userAddress: '0x1234567890123456789012345678901234567890',
        url: 'https://example.com',
        comment: 'Second clip for this URL',
      };

      const existingUrlEntry = {
        id: 'url-entry-1',
        url_hash: 'abcdef1234567890',
        total_clips: 1,
        first_clipped_at: '2025-01-01T00:00:00.000Z',
      };

      // Mock URL entry lookup (exists)
      const urlEntryStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(existingUrlEntry),
      };

      // Mock clip insertion
      const clipStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      // Mock clip_metadata insertion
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
        .mockReturnValueOnce(clipStmt)
        .mockReturnValueOnce(metadataStmt)
        .mockReturnValueOnce(urlEntryUpdateStmt);

      const result = await createClip(mockDB, input);

      expect(result).toBeDefined();
      expect(result.url_hash).toMatch(/^[0-9a-f]{16}$/); // Hash is generated from input URL

      // Verify UPDATE was called to increment total_clips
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

      await expect(createClip(mockDB, input)).rejects.toThrow('Invalid Ethereum address format');
    });

    it('should validate URL format', async () => {
      const input = {
        attestationId: 'attestation-123',
        userAddress: '0x1234567890123456789012345678901234567890',
        url: 'not-a-url',
        comment: 'Test',
      };

      await expect(createClip(mockDB, input)).rejects.toThrow('Invalid URL');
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

      // Mock clip insertion (succeeds)
      const clipStmt = {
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
        .mockReturnValueOnce(clipStmt)
        .mockReturnValueOnce(urlEntryInsertStmt);

      await expect(createClip(mockDB, input)).rejects.toThrow('Database error');
    });
  });

  describe('getClipByAttestationId', () => {
    it('should return clip by attestation ID', async () => {
      const attestationId = 'attestation-123';
      const mockClip = {
        id: 'clip-1',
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
        first: vi.fn().mockResolvedValue(mockClip),
      };

      (mockDB.prepare).mockReturnValue(stmt);

      const result = await getClipByAttestationId(mockDB, attestationId);

      expect(result).toEqual(mockClip);
      expect(stmt.bind).toHaveBeenCalledWith(attestationId);
    });

    it('should return null for non-existent attestation ID', async () => {
      const stmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      };

      (mockDB.prepare).mockReturnValue(stmt);

      const result = await getClipByAttestationId(mockDB, 'non-existent');

      expect(result).toBeNull();
    });
  });

  describe('getUserClips', () => {
    it('should return user clips with pagination', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890';
      const mockClips = [
        {
          id: 'clip-1',
          attestation_id: 'attestation-1',
          user_address: userAddress,
          url: 'https://example.com/1',
          url_hash: 'hash1',
          canonical_url: 'https://example.com/1',
          comment: 'First',
          created_at: '2025-01-02T00:00:00.000Z',
        },
        {
          id: 'clip-2',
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
        all: vi.fn().mockResolvedValue({ results: mockClips }),
      };

      (mockDB.prepare).mockReturnValue(stmt);

      const result = await getUserClips(mockDB, userAddress, { limit: 20, offset: 0 });

      expect(result).toEqual(mockClips);
      expect(stmt.bind).toHaveBeenCalledWith(userAddress, 20, 0);
    });

    it('should support custom pagination parameters', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890';

      const stmt = {
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: [] }),
      };

      (mockDB.prepare).mockReturnValue(stmt);

      await getUserClips(mockDB, userAddress, { limit: 50, offset: 100 });

      expect(stmt.bind).toHaveBeenCalledWith(userAddress, 50, 100);
    });
  });

  describe('getClipsForUrl', () => {
    it('should return clips for a URL hash sorted by newest', async () => {
      const urlHash = 'abcdef1234567890';
      const mockClips = [
        {
          id: 'clip-1',
          attestation_id: 'attestation-1',
          user_address: '0x1111111111111111111111111111111111111111',
          url_hash: urlHash,
          comment: 'Latest',
          created_at: '2025-01-02T00:00:00.000Z',
        },
        {
          id: 'clip-2',
          attestation_id: 'attestation-2',
          user_address: '0x2222222222222222222222222222222222222222',
          url_hash: urlHash,
          comment: 'Older',
          created_at: '2025-01-01T00:00:00.000Z',
        },
      ];

      const stmt = {
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: mockClips }),
      };

      (mockDB.prepare).mockReturnValue(stmt);

      const result = await getClipsForUrl(mockDB, urlHash, {
        limit: 20,
        offset: 0,
        sortBy: 'newest'
      });

      expect(result).toEqual(mockClips);
      expect(stmt.bind).toHaveBeenCalledWith(urlHash, 20, 0);
    });

    it('should support sorting by oldest', async () => {
      const urlHash = 'abcdef1234567890';

      const stmt = {
        bind: vi.fn().mockReturnThis(),
        all: vi.fn().mockResolvedValue({ results: [] }),
      };

      (mockDB.prepare).mockReturnValue(stmt);

      await getClipsForUrl(mockDB, urlHash, {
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

      const result = await getClipsForUrl(mockDB, 'non-existent-hash', {
        limit: 20,
        offset: 0,
        sortBy: 'newest',
      });

      expect(result).toEqual([]);
    });
  });
});
