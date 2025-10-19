/**
 * Input Validation and Sanitization Utilities
 *
 * Provides URL validation, SSRF prevention, and input sanitization.
 */

/**
 * Validates if a string is a valid URL
 *
 * @param url - URL string to validate
 * @returns true if valid URL
 */
export function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Checks if a URL is safe to fetch (SSRF prevention)
 *
 * Rejects:
 * - Non-HTTP/HTTPS protocols (file://, ftp://, data://, javascript://, blob://)
 * - Localhost and private IP ranges
 * - Link-local addresses (AWS metadata endpoint)
 *
 * @param url - URL string to check
 * @returns true if safe to fetch
 */
export function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);

    // Only allow HTTP and HTTPS
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }

    const hostname = parsed.hostname.toLowerCase();

    // Reject localhost
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0') {
      return false;
    }

    // Reject private IP ranges and link-local addresses
    if (isPrivateIP(hostname)) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Checks if a hostname is a private IP address
 *
 * Private ranges:
 * - 10.0.0.0/8
 * - 172.16.0.0/12
 * - 192.168.0.0/16
 * - 169.254.0.0/16 (link-local)
 *
 * @param hostname - Hostname to check
 * @returns true if private IP
 */
function isPrivateIP(hostname: string): boolean {
  // Check if it's an IP address
  const ipRegex = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
  const match = hostname.match(ipRegex);

  if (!match) {
    return false; // Not an IP address
  }

  const [, oct1, oct2, oct3, oct4] = match;
  const octets = [oct1, oct2, oct3, oct4].map(Number);

  // Validate octets
  if (octets.some((o) => o < 0 || o > 255)) {
    return false;
  }

  const [a, b] = octets;

  // 10.0.0.0/8
  if (a === 10) return true;

  // 172.16.0.0/12
  if (a === 172 && b >= 16 && b <= 31) return true;

  // 192.168.0.0/16
  if (a === 192 && b === 168) return true;

  // 169.254.0.0/16 (link-local, AWS metadata)
  if (a === 169 && b === 254) return true;

  return false;
}

/**
 * Sanitizes user input by trimming whitespace and removing null bytes
 *
 * @param input - Input string to sanitize
 * @returns Sanitized string
 */
export function sanitizeInput(input: string): string {
  return input
    .trim()
    .replace(/\x00/g, ''); // Remove null bytes
}

/**
 * Validates Ethereum address format
 *
 * @param address - Address string to validate
 * @returns true if valid Ethereum address
 */
export function validateEthereumAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}
