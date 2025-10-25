export const shortAddr = (address: string, pre = 6, post = 4) => `${address.slice(0, pre)}...${address.slice(-post)}`;

export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp * 1000) // Convert from Unix timestamp
  const now = new Date()
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)

  // Less than a minute ago
  if (diffInSeconds < 60) {
    return 'just now'
  }

  // Less than an hour ago
  if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60)
    return `${minutes}m ago`
  }

  // Less than a day ago
  if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600)
    return `${hours}h ago`
  }

  // Less than a week ago
  if (diffInSeconds < 604800) {
    const days = Math.floor(diffInSeconds / 86400)
    return `${days}d ago`
  }

  // Format as date
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
  })
}

/**
 * Extract domain from URL using regex
 * Example: https://www.basebatches.xyz/aaaaa.html -> basebatches.xyz
 */
export function extractDomainRegex(url: string): string {
  const match = url.match(/^(?:https?:\/\/)?(?:www\.)?([^/]+)/);
  return match ? match[1] : url;
}

/**
 * Extract domain from URL using URL API (safer, recommended)
 * Example: https://www.basebatches.xyz/aaaaa.html -> basebatches.xyz
 */
export function extractDomain(url: string): string {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname.replace(/^www\./, '');
  } catch {
    // Fallback to regex if URL is invalid
    return extractDomainRegex(url);
  }
}
