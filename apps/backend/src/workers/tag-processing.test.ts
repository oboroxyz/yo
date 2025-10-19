/**
 * Tag Processing Tests
 *
 * Tests for inline tag extraction, AI categorization, and storage.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { processTags } from './tag-processing';
import type { D1Database } from '@cloudflare/workers-types';
import type { Ai } from '@cloudflare/workers-types';

describe('processTags', () => {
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

    // Reset global mocks
    vi.resetAllMocks();
  });

  describe('Keyword extraction', () => {
    it('should extract keywords from page metadata', async () => {
      const job = {
        bookmarkId: 'bookmark-123',
        title: 'Introduction to TypeScript',
        description: 'Learn about TypeScript, JavaScript, and web development',
        keywords: ['typescript', 'javascript', 'programming'],
        userTags: [],
      };

      // Mock tag insertion
      mockFirst.mockResolvedValue({ id: 1 });
      mockRun.mockResolvedValue({ success: true });

      // Mock AI to return empty (test extraction only)
      (mockAI.run as any).mockResolvedValue({ response: null });

      await processTags(job, mockDB, mockAI);

      // Verify keywords were processed
      expect(mockPrepare).toHaveBeenCalled();
      expect(mockBind).toHaveBeenCalled();
      expect(mockRun).toHaveBeenCalled();
    });

    it('should handle empty keywords gracefully', async () => {
      const job = {
        bookmarkId: 'bookmark-empty',
        title: '',
        description: '',
        keywords: [],
        userTags: [],
      };

      mockRun.mockResolvedValue({ success: true });
      (mockAI.run as any).mockResolvedValue({ response: null });

      await processTags(job, mockDB, mockAI);

      // Should not fail with empty keywords
      expect(mockPrepare).not.toHaveBeenCalled();
    });
  });

  describe('AI categorization', () => {
    it('should use Cloudflare AI for tag suggestions', async () => {
      const job = {
        bookmarkId: 'bookmark-ai',
        title: 'Machine Learning Basics',
        description: 'Introduction to neural networks and deep learning',
        keywords: ['machine learning', 'ai'],
        userTags: [],
      };

      // Mock AI response
      (mockAI.run as any).mockResolvedValue({
        response: 'artificial-intelligence,data-science,technology',
      });

      mockFirst.mockResolvedValue({ id: 1 });
      mockRun.mockResolvedValue({ success: true });

      await processTags(job, mockDB, mockAI);

      // Verify AI was called with correct model
      expect(mockAI.run).toHaveBeenCalledWith(
        '@cf/meta/llama-2-7b-chat-int8',
        expect.objectContaining({
          prompt: expect.stringContaining('machine learning'),
        })
      );
    });

    it('should fallback gracefully if AI fails', async () => {
      const job = {
        bookmarkId: 'bookmark-ai-fail',
        title: 'Test Article',
        description: 'Test description',
        keywords: ['test'],
        userTags: [],
      };

      // Mock AI to throw error
      (mockAI.run as any).mockRejectedValue(new Error('AI service unavailable'));

      mockFirst.mockResolvedValue({ id: 1 });
      mockRun.mockResolvedValue({ success: true });

      // Should not throw - AI failure is non-fatal
      await processTags(job, mockDB, mockAI);

      // Should still process non-AI tags
      expect(mockPrepare).toHaveBeenCalled();
    });
  });

  describe('Tag source tracking', () => {
    it('should distinguish user-provided, auto-extracted, and AI-suggested tags', async () => {
      const job = {
        bookmarkId: 'bookmark-sources',
        title: 'Web Development',
        description: 'Learn HTML, CSS, and JavaScript',
        keywords: ['html', 'css'],
        userTags: ['frontend', 'tutorial'],
      };

      // Mock AI response
      (mockAI.run as any).mockResolvedValue({
        response: 'web-development,coding',
      });

      mockFirst.mockResolvedValue({ id: 1 });
      mockRun.mockResolvedValue({ success: true });

      await processTags(job, mockDB, mockAI);

      // Verify different sources were tracked
      const bindCalls = mockBind.mock.calls;

      // Should have calls with 'user', 'auto', and 'social' sources
      const sources = bindCalls
        .filter(call => call.length >= 3)
        .map(call => call[2]);

      expect(sources).toContain('user');
      expect(sources).toContain('auto');
      expect(sources).toContain('social');
    });
  });

  describe('Tag storage', () => {
    it('should upsert tags with ON CONFLICT handling', async () => {
      const job = {
        bookmarkId: 'bookmark-upsert',
        title: 'Test',
        description: 'Test',
        keywords: ['javascript'],
        userTags: [],
      };

      mockFirst.mockResolvedValue({ id: 1 });
      mockRun.mockResolvedValue({ success: true });
      (mockAI.run as any).mockResolvedValue({ response: null });

      await processTags(job, mockDB, mockAI);

      // Verify ON CONFLICT query was used
      const insertCalls = mockPrepare.mock.calls.filter(call =>
        call[0].includes('INSERT INTO tags')
      );
      expect(insertCalls.length).toBeGreaterThan(0);
      expect(insertCalls[0][0]).toContain('ON CONFLICT');
    });

    it('should increment usage_count for existing tags', async () => {
      const job = {
        bookmarkId: 'bookmark-existing',
        title: 'Test',
        description: 'Test',
        keywords: ['popular-tag'],
        userTags: [],
      };

      mockFirst.mockResolvedValue({ id: 5 });
      mockRun.mockResolvedValue({ success: true });
      (mockAI.run as any).mockResolvedValue({ response: null });

      await processTags(job, mockDB, mockAI);

      // Verify usage_count increment in ON CONFLICT clause
      const insertCalls = mockPrepare.mock.calls.filter(call =>
        call[0].includes('INSERT INTO tags')
      );
      expect(insertCalls[0][0]).toContain('usage_count = usage_count + 1');
    });

    it('should create bookmark_tags relationships', async () => {
      const job = {
        bookmarkId: 'bookmark-relationships',
        title: 'Test',
        description: 'Test',
        keywords: ['tag1', 'tag2'],
        userTags: [],
      };

      mockFirst.mockResolvedValue({ id: 1 });
      mockRun.mockResolvedValue({ success: true });
      (mockAI.run as any).mockResolvedValue({ response: null });

      await processTags(job, mockDB, mockAI);

      // Verify bookmark_tags insert was called
      const linkCalls = mockPrepare.mock.calls.filter(call =>
        call[0].includes('INSERT INTO bookmark_tags')
      );
      expect(linkCalls.length).toBeGreaterThan(0);
    });
  });

  describe('Error handling', () => {
    it('should handle database errors gracefully (non-fatal)', async () => {
      const job = {
        bookmarkId: 'bookmark-db-error',
        title: 'Test',
        description: 'Test',
        keywords: ['test'],
        userTags: [],
      };

      // Mock database error
      mockRun.mockRejectedValue(new Error('Database error'));
      (mockAI.run as any).mockResolvedValue({ response: null });

      // Should not throw - tag processing is non-fatal
      await processTags(job, mockDB, mockAI);
    });

    it('should handle idempotent processing (same bookmark processed twice)', async () => {
      const job = {
        bookmarkId: 'bookmark-idempotent',
        title: 'Test',
        description: 'Test',
        keywords: ['test'],
        userTags: [],
      };

      mockFirst.mockResolvedValue({ id: 1 });
      mockRun.mockResolvedValue({ success: true });
      (mockAI.run as any).mockResolvedValue({ response: null });

      // Process twice
      await processTags(job, mockDB, mockAI);
      await processTags(job, mockDB, mockAI);

      // Should use ON CONFLICT DO NOTHING for bookmark_tags
      const linkCalls = mockPrepare.mock.calls.filter(call =>
        call[0].includes('INSERT INTO bookmark_tags')
      );
      expect(linkCalls[0][0]).toContain('ON CONFLICT DO NOTHING');
    });
  });
});
