/**
 * URL Hash Service
 *
 * Re-exports URL hashing utilities from shared @yo-box/libs package.
 * This ensures consistent URL hashing across backend and frontend.
 */

export {
  areUrlsEquivalent,
  extractDomain,
  generateDomainHash,
  generateUrlHash
} from '@yo-box/libs/utils/url-hash';

