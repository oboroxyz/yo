/**
 * URL Hash Service
 *
 * Re-exports URL hashing utilities from shared @yo-box/libs package.
 * This ensures consistent URL hashing across backend and frontend.
 */

export {
  generateUrlHash,
  areUrlsEquivalent,
  extractDomain,
  generateDomainHash,
} from '@yo-box/libs/utils/url-hash'
