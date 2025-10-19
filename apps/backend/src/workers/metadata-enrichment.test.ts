/**
 * Metadata Enrichment Worker Tests
 *
 * Tests for background metadata fetching and Open Graph parsing.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { enrichMetadata } from './metadata-enrichment';
import type { D1Database } from '@cloudflare/workers-types';
import type { Ai } from '@cloudflare/workers-types';

describe('enrichMetadata', () => {
  let mockDB: D1Database;
  let mockAI: Ai;
  let mockPrepare: ReturnType<typeof vi.fn>;
  let mockRun: ReturnType<typeof vi.fn>;
  let mockFirst: ReturnType<typeof vi.fn>;
  let mockBind: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    // Reset mocks
    mockRun = vi.fn();
    mockFirst = vi.fn();
    mockBind = vi.fn(() => ({
      run: mockRun,
      first: mockFirst,
    }));
    mockPrepare = vi.fn(() => ({
      bind: mockBind,
      run: mockRun,
      first: mockFirst,
    }));

    mockDB = {
      prepare: mockPrepare,
    } as unknown as D1Database;

    mockAI = {
      run: vi.fn(),
    } as unknown as Ai;

    // Mock AI to return empty by default (can be overridden in individual tests)
    (mockAI.run as any).mockResolvedValue({ response: null });

    // Reset global fetch mock
    vi.resetAllMocks();
  });

  describe('Successful metadata enrichment', () => {
    it('should fetch URL content and extract Open Graph metadata', async () => {
      const job = {
        bookmarkId: 'bookmark-123',
        url: 'https://example.com/article',
        urlHash: 'abc123def456',
      };

      // Mock successful fetch response
      const mockHTML = `
        <html>
          <head>
            <title>Example Article</title>
            <meta property="og:title" content="Example Article - Full Title" />
            <meta property="og:description" content="This is an example article for testing" />
            <meta property="og:image" content="https://example.com/image.jpg" />
            <meta name="description" content="Regular meta description" />
            <link rel="icon" href="/favicon.ico" />
          </head>
        </html>
      `;

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue(mockHTML),
      });

      mockRun.mockResolvedValue({ success: true });

      await enrichMetadata(job, mockDB, mockAI);

      // Verify fetch was called with correct URL
      expect(global.fetch).toHaveBeenCalledWith(
        job.url,
        expect.objectContaining({
          signal: expect.any(AbortSignal),
        })
      );

      // Verify metadata was stored in database
      expect(mockPrepare).toHaveBeenCalled();
      expect(mockBind).toHaveBeenCalledWith(
        job.bookmarkId,
        job.urlHash,
        'Example Article',
        'Example Article - Full Title',
        'Regular meta description',
        'This is an example article for testing',
        'https://example.com/image.jpg',
        expect.stringContaining('favicon.ico'),
        null, // no author in this test
        null, // no published_date in this test
        'completed',
        expect.any(String) // timestamp
      );
      expect(mockRun).toHaveBeenCalled();
    });

    it('should handle URLs with minimal metadata', async () => {
      const job = {
        bookmarkId: 'bookmark-456',
        url: 'https://minimal.com',
        urlHash: 'def456ghi789',
      };

      const mockHTML = `
        <html>
          <head>
            <title>Minimal Page</title>
          </head>
        </html>
      `;

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue(mockHTML),
      });

      mockRun.mockResolvedValue({ success: true });

      await enrichMetadata(job, mockDB, mockAI);

      expect(mockBind).toHaveBeenCalledWith(
        job.bookmarkId,
        job.urlHash,
        'Minimal Page',
        null, // no og:title
        null, // no description
        null, // no og:description
        null, // no og:image
        null, // no favicon
        null, // no author
        null, // no published_date
        'completed',
        expect.any(String)
      );
    });

    it('should extract author and published date metadata', async () => {
      const job = {
        bookmarkId: 'bookmark-article',
        url: 'https://blog.example.com/article',
        urlHash: 'article123',
      };

      const mockHTML = `
        <html>
          <head>
            <title>My Blog Post</title>
            <meta property="og:title" content="My Blog Post - Full Title" />
            <meta name="author" content="John Doe" />
            <meta property="article:published_time" content="2025-01-15T10:00:00Z" />
            <meta property="og:description" content="A great article about testing" />
          </head>
        </html>
      `;

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue(mockHTML),
      });

      mockRun.mockResolvedValue({ success: true });

      await enrichMetadata(job, mockDB, mockAI);

      // Verify author and published_date are stored
      expect(mockBind).toHaveBeenCalledWith(
        job.bookmarkId,
        job.urlHash,
        'My Blog Post',
        'My Blog Post - Full Title',
        null, // no regular description
        'A great article about testing',
        null, // no og:image
        null, // no favicon
        'John Doe', // author
        '2025-01-15T10:00:00Z', // published_date
        'completed',
        expect.any(String)
      );

      expect(mockRun).toHaveBeenCalled();
    });

    it('should extract favicon with different formats', async () => {
      const job = {
        bookmarkId: 'bookmark-favicon-test',
        url: 'https://example.com',
        urlHash: 'favicon123',
      };

      const mockHTML = `
        <html>
          <head>
            <title>Favicon Test</title>
            <link rel="shortcut icon" href="/favicon.png" />
          </head>
        </html>
      `;

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue(mockHTML),
      });

      mockRun.mockResolvedValue({ success: true });

      await enrichMetadata(job, mockDB, mockAI);

      // Verify favicon is resolved to absolute URL
      // Find the metadata storage call (INSERT INTO bookmark_metadata)
      const metadataStorageCallIndex = mockPrepare.mock.calls.findIndex(call =>
        call[0].includes('INSERT INTO bookmark_metadata')
      );
      const bindArgs = mockBind.mock.calls[metadataStorageCallIndex];
      const faviconArg = bindArgs[7]; // favicon is 8th argument (index 7)

      expect(faviconArg).toContain('https://example.com/favicon.png');
    });

    it('should enforce 10-second timeout on fetch', async () => {
      const job = {
        bookmarkId: 'bookmark-789',
        url: 'https://slow.com',
        urlHash: 'ghi789jkl012',
      };

      // Mock AbortError to simulate timeout
      const abortError = new Error('The operation was aborted');
      abortError.name = 'AbortError';

      global.fetch = vi.fn().mockRejectedValue(abortError);

      mockRun.mockResolvedValue({ success: true });

      await enrichMetadata(job, mockDB, mockAI);

      // Verify fetch_status was set to 'failed'
      const updateCall = mockPrepare.mock.calls.find((call) =>
        call[0].includes('UPDATE bookmark_metadata')
      );
      expect(updateCall).toBeDefined();
      expect(mockBind).toHaveBeenCalledWith(job.bookmarkId, 'failed', expect.any(String));
    });
  });

  describe('Error handling', () => {
    it('should mark fetch_status as failed on HTTP 404', async () => {
      const job = {
        bookmarkId: 'bookmark-404',
        url: 'https://example.com/not-found',
        urlHash: 'xyz789',
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        text: vi.fn().mockResolvedValue(''),
      });

      mockRun.mockResolvedValue({ success: true });

      await enrichMetadata(job, mockDB, mockAI);

      // Verify partial metadata was stored with failed status
      const updateCall = mockPrepare.mock.calls.find((call) =>
        call[0].includes('UPDATE bookmark_metadata')
      );
      expect(updateCall).toBeDefined();
      expect(mockBind).toHaveBeenCalledWith(
        job.bookmarkId,
        'failed',
        expect.any(String)
      );
    });

    it('should mark fetch_status as failed on HTTP 500', async () => {
      const job = {
        bookmarkId: 'bookmark-500',
        url: 'https://example.com/error',
        urlHash: 'err500',
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        text: vi.fn().mockResolvedValue(''),
      });

      mockRun.mockResolvedValue({ success: true });

      await enrichMetadata(job, mockDB, mockAI);

      const updateCall = mockPrepare.mock.calls.find((call) =>
        call[0].includes('UPDATE bookmark_metadata')
      );
      expect(updateCall).toBeDefined();
      expect(mockBind).toHaveBeenCalledWith(
        job.bookmarkId,
        'failed',
        expect.any(String)
      );
    });

    it('should handle network errors gracefully', async () => {
      const job = {
        bookmarkId: 'bookmark-network',
        url: 'https://example.com/network-error',
        urlHash: 'netErr',
      };

      global.fetch = vi.fn().mockRejectedValue(new Error('Network error'));

      mockRun.mockResolvedValue({ success: true });

      await enrichMetadata(job, mockDB, mockAI);

      // Should not throw - errors are logged and marked as failed
      const updateCall = mockPrepare.mock.calls.find((call) =>
        call[0].includes('UPDATE bookmark_metadata')
      );
      expect(updateCall).toBeDefined();
      expect(mockBind).toHaveBeenCalledWith(
        job.bookmarkId,
        'failed',
        expect.any(String)
      );
    });

    it('should handle database errors gracefully', async () => {
      const job = {
        bookmarkId: 'bookmark-db-error',
        url: 'https://example.com/article',
        urlHash: 'dbErr',
      };

      const mockHTML = '<html><head><title>Test</title></head></html>';

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue(mockHTML),
      });

      // Mock database error
      mockRun.mockRejectedValue(new Error('Database error'));

      await expect(enrichMetadata(job, mockDB)).rejects.toThrow('Database error');
    });
  });

  describe('Content size limits', () => {
    it('should truncate content exceeding 5MB limit', async () => {
      const job = {
        bookmarkId: 'bookmark-large',
        url: 'https://example.com/large',
        urlHash: 'large123',
      };

      // Create a 6MB response (exceeds 5MB limit)
      const largeContent = 'x'.repeat(6 * 1024 * 1024);
      const largeHTML = `
        <html>
          <head>
            <title>Large Page</title>
            <meta property="og:description" content="${largeContent}" />
          </head>
        </html>
      `;

      // Mock console.warn to verify warning is logged
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue(largeHTML),
      });

      mockRun.mockResolvedValue({ success: true });

      await enrichMetadata(job, mockDB, mockAI);

      // Should log warning about truncation
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Content size exceeds 5MB limit')
      );

      // Should still complete successfully with truncated content
      expect(mockRun).toHaveBeenCalled();
      const bindCall = mockBind.mock.calls.find((call) =>
        call.includes('Large Page')
      );
      expect(bindCall).toBeDefined();

      consoleWarnSpy.mockRestore();
    });

    it('should handle content under 5MB limit normally', async () => {
      const job = {
        bookmarkId: 'bookmark-small',
        url: 'https://example.com/small',
        urlHash: 'small123',
      };

      // Create a 1MB response (under limit)
      const smallHTML = `
        <html>
          <head>
            <title>Small Page</title>
            <meta property="og:description" content="${'x'.repeat(1024 * 1024)}" />
          </head>
        </html>
      `;

      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue(smallHTML),
      });

      mockRun.mockResolvedValue({ success: true });

      await enrichMetadata(job, mockDB, mockAI);

      // Should NOT log warning for content under limit
      expect(consoleWarnSpy).not.toHaveBeenCalled();

      expect(mockRun).toHaveBeenCalled();

      consoleWarnSpy.mockRestore();
    });
  });

  describe('URL protocol validation', () => {
    it('should only fetch HTTP/HTTPS URLs', async () => {
      const job = {
        bookmarkId: 'bookmark-file',
        url: 'file:///etc/passwd',
        urlHash: 'file123',
      };

      mockRun.mockResolvedValue({ success: true });

      await enrichMetadata(job, mockDB, mockAI);

      // Should reject dangerous protocols
      expect(global.fetch).not.toHaveBeenCalled();

      const updateCall = mockPrepare.mock.calls.find((call) =>
        call[0].includes('UPDATE bookmark_metadata')
      );
      expect(updateCall).toBeDefined();
      expect(mockBind).toHaveBeenCalledWith(
        job.bookmarkId,
        'failed',
        expect.any(String)
      );
    });

    it('should reject ftp:// URLs', async () => {
      const job = {
        bookmarkId: 'bookmark-ftp',
        url: 'ftp://example.com/file',
        urlHash: 'ftp123',
      };

      mockRun.mockResolvedValue({ success: true });

      await enrichMetadata(job, mockDB, mockAI);

      expect(global.fetch).not.toHaveBeenCalled();
      expect(mockBind).toHaveBeenCalledWith(
        job.bookmarkId,
        'failed',
        expect.any(String)
      );
    });
  });
});
