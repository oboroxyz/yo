/**
 * URL Normalization Service
 *
 * Re-exports URL normalization utilities from shared @yo-box/libs package.
 * This ensures consistent URL normalization across backend and frontend.
 */

export {
  applyDomainRules,
  isValidUrl,
  normalizeTrailingSlash,
  normalizeUrl,
  removeFragment,
  removeTrackingParams,
  sortQueryParams,
} from '@yo-box/libs/utils/url-normalization'
