import { describe, it, expect } from 'vitest';
import { generateUrlHash, areUrlsEquivalent } from './url-hash';

describe('URL Hash Service', () => {
  describe('generateUrlHash', () => {
    it('should generate 16-character hex hash', async () => {
      const url = 'https://example.com/page';
      const hash = await generateUrlHash(url);

      expect(hash).toMatch(/^[0-9a-f]{16}$/);
      expect(hash.length).toBe(16);
    });

    it('should generate same hash for same normalized URL', async () => {
      const url1 = 'https://example.com/page?a=1&b=2';
      const url2 = 'https://example.com/page?a=1&b=2';

      expect(await generateUrlHash(url1)).toBe(await generateUrlHash(url2));
    });

    it('should generate same hash for URLs with different param order', async () => {
      const url1 = 'https://example.com/page?a=1&b=2';
      const url2 = 'https://example.com/page?b=2&a=1';

      // Both should normalize to same order, thus same hash
      expect(await generateUrlHash(url1)).toBe(await generateUrlHash(url2));
    });

    it('should generate same hash ignoring tracking parameters', async () => {
      const url1 = 'https://example.com/page?id=123';
      const url2 = 'https://example.com/page?id=123&utm_source=twitter';

      expect(await generateUrlHash(url1)).toBe(await generateUrlHash(url2));
    });

    it('should generate different hash for different URLs', async () => {
      const url1 = 'https://example.com/page1';
      const url2 = 'https://example.com/page2';

      expect(await generateUrlHash(url1)).not.toBe(await generateUrlHash(url2));
    });

    it('should generate same hash for twitter.com and x.com', async () => {
      const url1 = 'https://twitter.com/username/status/123';
      const url2 = 'https://x.com/username/status/123';

      expect(await generateUrlHash(url1)).toBe(await generateUrlHash(url2));
    });

    it('should generate same hash for youtu.be and youtube.com', async () => {
      const url1 = 'https://youtu.be/dQw4w9WgXcQ';
      const url2 = 'https://youtube.com/watch?v=dQw4w9WgXcQ';

      expect(await generateUrlHash(url1)).toBe(await generateUrlHash(url2));
    });

    it('should generate different hash for HTTP vs HTTPS', async () => {
      const url1 = 'http://example.com/page';
      const url2 = 'https://example.com/page';

      // Intentionally different to track HTTP and HTTPS separately
      expect(await generateUrlHash(url1)).not.toBe(await generateUrlHash(url2));
    });

    it('should handle URLs with fragments (ignore them)', async () => {
      const url1 = 'https://example.com/page#section';
      const url2 = 'https://example.com/page#different';

      // Fragments are typically ignored in normalization
      expect(await generateUrlHash(url1)).toBe(await generateUrlHash(url2));
    });

    it('should throw error for invalid URLs', async () => {
      await expect(generateUrlHash('not a url')).rejects.toThrow();
    });

    it('should throw error for non-HTTP(S) protocols', async () => {
      await expect(generateUrlHash('ftp://example.com')).rejects.toThrow();
    });
  });

  describe('areUrlsEquivalent', () => {
    it('should return true for identical URLs', async () => {
      const url1 = 'https://example.com/page';
      const url2 = 'https://example.com/page';

      expect(await areUrlsEquivalent(url1, url2)).toBe(true);
    });

    it('should return true for URLs with different param order', async () => {
      const url1 = 'https://example.com/page?z=3&a=1&m=2';
      const url2 = 'https://example.com/page?a=1&m=2&z=3';

      expect(await areUrlsEquivalent(url1, url2)).toBe(true);
    });

    it('should return true ignoring tracking params', async () => {
      const url1 = 'https://example.com/page';
      const url2 = 'https://example.com/page?utm_source=twitter&utm_medium=social';

      expect(await areUrlsEquivalent(url1, url2)).toBe(true);
    });

    it('should return true for twitter.com vs x.com', async () => {
      const url1 = 'https://twitter.com/user/status/123';
      const url2 = 'https://x.com/user/status/123';

      expect(await areUrlsEquivalent(url1, url2)).toBe(true);
    });

    it('should return true for youtu.be vs youtube.com', async () => {
      const url1 = 'https://youtu.be/VIDEO_ID';
      const url2 = 'https://youtube.com/watch?v=VIDEO_ID';

      expect(await areUrlsEquivalent(url1, url2)).toBe(true);
    });

    it('should return false for different pages', async () => {
      const url1 = 'https://example.com/page1';
      const url2 = 'https://example.com/page2';

      expect(await areUrlsEquivalent(url1, url2)).toBe(false);
    });

    it('should return false for HTTP vs HTTPS', async () => {
      const url1 = 'http://example.com/page';
      const url2 = 'https://example.com/page';

      expect(await areUrlsEquivalent(url1, url2)).toBe(false);
    });

    it('should handle trailing slashes correctly', async () => {
      const url1 = 'https://example.com/page/';
      const url2 = 'https://example.com/page';

      expect(await areUrlsEquivalent(url1, url2)).toBe(true);
    });

    it('should preserve root path trailing slash difference', async () => {
      const url1 = 'https://example.com/';
      const url2 = 'https://example.com';

      // Both normalize to trailing slash on root
      expect(await areUrlsEquivalent(url1, url2)).toBe(true);
    });
  });
});
