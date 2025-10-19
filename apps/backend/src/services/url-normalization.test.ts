import { describe, it, expect } from 'vitest';
import {
  normalizeUrl,
  removeTrackingParams,
  sortQueryParams,
  normalizeTrailingSlash,
  applyDomainRules,
  isValidUrl,
} from './url-normalization';

describe('URL Normalization Service', () => {
  describe('isValidUrl', () => {
    it('should accept valid HTTP URLs', () => {
      expect(isValidUrl('http://example.com')).toBe(true);
    });

    it('should accept valid HTTPS URLs', () => {
      expect(isValidUrl('https://example.com')).toBe(true);
    });

    it('should reject non-HTTP(S) protocols', () => {
      expect(isValidUrl('ftp://example.com')).toBe(false);
      expect(isValidUrl('file:///path/to/file')).toBe(false);
      expect(isValidUrl('data:text/plain,Hello')).toBe(false);
    });

    it('should reject invalid URLs', () => {
      expect(isValidUrl('not a url')).toBe(false);
      expect(isValidUrl('')).toBe(false);
    });
  });

  describe('removeTrackingParams', () => {
    it('should remove utm_ parameters', () => {
      const url = 'https://example.com/page?utm_source=twitter&utm_medium=social&id=123';
      const result = removeTrackingParams(url);
      expect(result).toBe('https://example.com/page?id=123');
    });

    it('should remove fbclid parameter', () => {
      const url = 'https://example.com/page?fbclid=ABC123&id=456';
      const result = removeTrackingParams(url);
      expect(result).toBe('https://example.com/page?id=456');
    });

    it('should remove gclid parameter', () => {
      const url = 'https://example.com/page?gclid=XYZ789&id=456';
      const result = removeTrackingParams(url);
      expect(result).toBe('https://example.com/page?id=456');
    });

    it('should remove multiple tracking parameters', () => {
      const url = 'https://example.com/page?utm_source=google&fbclid=ABC&gclid=XYZ&id=1';
      const result = removeTrackingParams(url);
      expect(result).toBe('https://example.com/page?id=1');
    });

    it('should handle URLs with no parameters', () => {
      const url = 'https://example.com/page';
      const result = removeTrackingParams(url);
      expect(result).toBe('https://example.com/page');
    });

    it('should handle URLs with only tracking parameters', () => {
      const url = 'https://example.com/page?utm_source=twitter';
      const result = removeTrackingParams(url);
      expect(result).toBe('https://example.com/page');
    });
  });

  describe('sortQueryParams', () => {
    it('should sort query parameters alphabetically', () => {
      const url = 'https://example.com/page?z=3&a=1&m=2';
      const result = sortQueryParams(url);
      expect(result).toBe('https://example.com/page?a=1&m=2&z=3');
    });

    it('should handle URLs with no parameters', () => {
      const url = 'https://example.com/page';
      const result = sortQueryParams(url);
      expect(result).toBe('https://example.com/page');
    });

    it('should preserve parameter values', () => {
      const url = 'https://example.com/page?name=John%20Doe&age=30';
      const result = sortQueryParams(url);
      // URL encoding may differ (%20 vs +), but value should be preserved
      expect(result).toMatch(/name=John(\+|%20)Doe/);
      expect(result).toContain('age=30');
    });
  });

  describe('normalizeTrailingSlash', () => {
    it('should remove trailing slash from non-root paths', () => {
      expect(normalizeTrailingSlash('https://example.com/page/')).toBe('https://example.com/page');
    });

    it('should preserve trailing slash for root path', () => {
      expect(normalizeTrailingSlash('https://example.com/')).toBe('https://example.com/');
    });

    it('should not add trailing slash if missing on root', () => {
      expect(normalizeTrailingSlash('https://example.com')).toBe('https://example.com/');
    });

    it('should handle URLs without trailing slashes', () => {
      expect(normalizeTrailingSlash('https://example.com/page')).toBe('https://example.com/page');
    });
  });

  describe('applyDomainRules', () => {
    describe('Twitter/X normalization', () => {
      it('should normalize twitter.com to x.com', () => {
        const url = 'https://twitter.com/username/status/123';
        const result = applyDomainRules(url);
        expect(result).toBe('https://x.com/username/status/123');
      });

      it('should remove mobile prefix', () => {
        const url = 'https://mobile.twitter.com/username/status/123';
        const result = applyDomainRules(url);
        expect(result).toBe('https://x.com/username/status/123');
      });

      it('should preserve x.com URLs', () => {
        const url = 'https://x.com/username/status/123';
        const result = applyDomainRules(url);
        expect(result).toBe('https://x.com/username/status/123');
      });
    });

    describe('YouTube normalization', () => {
      it('should normalize youtu.be to youtube.com', () => {
        const url = 'https://youtu.be/dQw4w9WgXcQ';
        const result = applyDomainRules(url);
        expect(result).toBe('https://youtube.com/watch?v=dQw4w9WgXcQ');
      });

      it('should normalize m.youtube.com to youtube.com', () => {
        const url = 'https://m.youtube.com/watch?v=dQw4w9WgXcQ';
        const result = applyDomainRules(url);
        expect(result).toBe('https://youtube.com/watch?v=dQw4w9WgXcQ');
      });

      it('should remove www prefix', () => {
        const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
        const result = applyDomainRules(url);
        expect(result).toBe('https://youtube.com/watch?v=dQw4w9WgXcQ');
      });
    });

    describe('GitHub normalization', () => {
      it('should remove www prefix', () => {
        const url = 'https://www.github.com/user/repo';
        const result = applyDomainRules(url);
        expect(result).toBe('https://github.com/user/repo');
      });

      it('should preserve github.com URLs', () => {
        const url = 'https://github.com/user/repo/issues/123';
        const result = applyDomainRules(url);
        expect(result).toBe('https://github.com/user/repo/issues/123');
      });
    });

    it('should not modify other domains', () => {
      const url = 'https://example.com/page';
      const result = applyDomainRules(url);
      expect(result).toBe('https://example.com/page');
    });
  });

  describe('normalizeUrl (integration)', () => {
    it('should apply all normalization steps', () => {
      const url = 'https://www.youtube.com/watch?utm_source=twitter&v=dQw4w9WgXcQ&z=1&a=2';
      const result = normalizeUrl(url);

      // Should: remove www, remove utm, sort params
      expect(result).toBe('https://youtube.com/watch?a=2&v=dQw4w9WgXcQ&z=1');
    });

    it('should normalize Twitter URLs completely', () => {
      const url = 'https://twitter.com/username/status/123?utm_source=share';
      const result = normalizeUrl(url);
      expect(result).toBe('https://x.com/username/status/123');
    });

    it('should handle trailing slashes correctly', () => {
      const url = 'https://example.com/page/?utm_source=twitter';
      const result = normalizeUrl(url);
      expect(result).toBe('https://example.com/page');
    });

    it('should preserve root path trailing slash', () => {
      const url = 'https://example.com/?utm_source=twitter';
      const result = normalizeUrl(url);
      expect(result).toBe('https://example.com/');
    });

    it('should treat HTTP and HTTPS as different', () => {
      const http = normalizeUrl('http://example.com/page');
      const https = normalizeUrl('https://example.com/page');

      // Both should normalize but keep their protocol
      expect(http).toBe('http://example.com/page');
      expect(https).toBe('https://example.com/page');
    });

    it('should handle complex GitHub URLs', () => {
      const url = 'https://www.github.com/user/repo/issues/123?utm_medium=social';
      const result = normalizeUrl(url);
      expect(result).toBe('https://github.com/user/repo/issues/123');
    });

    it('should throw error for invalid URLs', () => {
      expect(() => normalizeUrl('not a url')).toThrow();
    });

    it('should throw error for non-HTTP(S) protocols', () => {
      expect(() => normalizeUrl('ftp://example.com')).toThrow();
    });
  });
});
