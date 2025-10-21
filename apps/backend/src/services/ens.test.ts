import { describe, expect, it } from 'vitest';
import { shouldRefreshENS } from './ens';

describe('ENS Service', () => {
  // Note: resolveENS and getENSAvatar require actual RPC calls and are tested in integration tests

  describe('shouldRefreshENS', () => {
    it('should return true if never verified', () => {
      const lastVerified = null;

      const result = shouldRefreshENS(lastVerified);

      expect(result).toBe(true);
    });

    it('should return true if verified more than 24 hours ago', () => {
      const now = new Date();
      const lastVerified = new Date(now.getTime() - 25 * 60 * 60 * 1000); // 25 hours ago

      const result = shouldRefreshENS(lastVerified.toISOString());

      expect(result).toBe(true);
    });

    it('should return false if verified less than 24 hours ago', () => {
      const now = new Date();
      const lastVerified = new Date(now.getTime() - 23 * 60 * 60 * 1000); // 23 hours ago

      const result = shouldRefreshENS(lastVerified.toISOString());

      expect(result).toBe(false);
    });

    it('should handle exactly 24 hour boundary', () => {
      const now = new Date();
      const lastVerified = new Date(now.getTime() - 24 * 60 * 60 * 1000); // Exactly 24 hours ago

      const result = shouldRefreshENS(lastVerified.toISOString());

      expect(result).toBe(false); // Not MORE than 24 hours
    });
  });
});
