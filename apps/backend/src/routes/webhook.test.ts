import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Hono } from 'hono';
import { webhookRoutes } from './webhook';
import type { CloudflareBindings } from '../types/env';

describe('Webhook Routes', () => {
  let app: Hono<{ Bindings: CloudflareBindings }>;
  let mockEnv: CloudflareBindings;

  beforeEach(() => {
    app = new Hono<{ Bindings: CloudflareBindings }>();
    app.route('/webhook', webhookRoutes);

    // Mock D1 database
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

  describe('POST /webhook/eas', () => {
    it('should create bookmark from valid EAS webhook payload', async () => {
      const webhookPayload = {
        attestationId: '0xattestation123',
        attester: '0x1234567890123456789012345678901234567890',
        recipient: '0x0000000000000000000000000000000000000000',
        data: {
          url: 'https://example.com',
          comment: 'Great article!',
          tags: 'tech,blockchain',
        },
        timestamp: Date.now(),
      };

      // Mock URL entry lookup (not exists)
      const urlEntryStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      };

      // Mock user profile lookup (not exists)
      const userProfileStmt = {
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

      // Mock user profile insertion
      const userProfileInsertStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      (mockEnv.DB.prepare as any)
        .mockReturnValueOnce(userProfileStmt) // User profile lookup
        .mockReturnValueOnce(userProfileInsertStmt) // User profile insertion
        .mockReturnValueOnce(urlEntryStmt) // URL entry lookup
        .mockReturnValueOnce(bookmarkStmt) // Bookmark insertion
        .mockReturnValueOnce(metadataStmt) // Bookmark metadata insertion
        .mockReturnValueOnce(urlEntryInsertStmt); // URL entry insertion

      const res = await app.request(
        '/webhook/eas',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(webhookPayload),
        },
        mockEnv
      );

      expect(res.status).toBe(201);

      const json = await res.json();
      expect(json).toMatchObject({
        success: true,
        data: {
          bookmarkId: expect.any(String),
          urlHash: expect.any(String),
        },
      });
    });

    it('should return 400 for invalid payload', async () => {
      const invalidPayload = {
        // Missing required fields
        attestationId: '0xattestation123',
      };

      const res = await app.request(
        '/webhook/eas',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(invalidPayload),
        },
        mockEnv
      );

      expect(res.status).toBe(400);
    });

    it('should return 409 for duplicate attestation ID', async () => {
      const webhookPayload = {
        attestationId: '0xduplicate',
        attester: '0x1234567890123456789012345678901234567890',
        recipient: '0x0000000000000000000000000000000000000000',
        data: {
          url: 'https://example.com',
          comment: 'Test',
          tags: '',
        },
        timestamp: Date.now(),
      };

      // Mock URL entry lookup
      const urlEntryStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({ id: 'url-entry-1' }),
      };

      // Mock user profile lookup
      const userProfileStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({ user_address: webhookPayload.attester }),
      };

      // Mock bookmark insertion that fails (duplicate)
      const bookmarkStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockRejectedValue(
          new Error('UNIQUE constraint failed: bookmarks.attestation_id')
        ),
      };

      (mockEnv.DB.prepare as any)
        .mockReturnValueOnce(urlEntryStmt)
        .mockReturnValueOnce(userProfileStmt)
        .mockReturnValueOnce(bookmarkStmt);

      const res = await app.request(
        '/webhook/eas',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(webhookPayload),
        },
        mockEnv
      );

      expect(res.status).toBe(409);

      const json = await res.json();
      expect(json.error).toBe('Conflict');
    });

    it('should return 400 for invalid URL', async () => {
      const webhookPayload = {
        attestationId: '0xattestation123',
        attester: '0x1234567890123456789012345678901234567890',
        recipient: '0x0000000000000000000000000000000000000000',
        data: {
          url: 'not-a-valid-url',
          comment: 'Test',
          tags: '',
        },
        timestamp: Date.now(),
      };

      const res = await app.request(
        '/webhook/eas',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(webhookPayload),
        },
        mockEnv
      );

      expect(res.status).toBe(400);

      const json = await res.json();
      // Zod validation error
      expect(json.error).toBeDefined();
    });

    it('should handle missing data fields gracefully', async () => {
      const webhookPayload = {
        attestationId: '0xattestation123',
        attester: '0x1234567890123456789012345678901234567890',
        recipient: '0x0000000000000000000000000000000000000000',
        data: {
          url: 'https://example.com',
          // comment and tags are optional
        },
        timestamp: Date.now(),
      };

      // Mock URL entry lookup (not exists)
      const urlEntryStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      };

      // Mock user profile lookup (not exists)
      const userProfileStmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      };

      // Mock bookmark insertion
      const bookmarkStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      // Mock URL entry insertion
      const urlEntryInsertStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      // Mock user profile insertion
      const userProfileInsertStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      // Mock bookmark_metadata insertion
      const metadataStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      };

      (mockEnv.DB.prepare as any)
        .mockReturnValueOnce(userProfileStmt)
        .mockReturnValueOnce(userProfileInsertStmt)
        .mockReturnValueOnce(urlEntryStmt)
        .mockReturnValueOnce(bookmarkStmt)
        .mockReturnValueOnce(metadataStmt)
        .mockReturnValueOnce(urlEntryInsertStmt);

      const res = await app.request(
        '/webhook/eas',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(webhookPayload),
        },
        mockEnv
      );

      expect(res.status).toBe(201);
    });
  });
});
