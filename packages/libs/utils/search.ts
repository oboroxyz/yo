export function normalizeSearchQuery(value?: string | null, minWordLength = 3): string {
  if (!value) {
    return ''
  }

  return value
    .trim()
    .split(/\s+/)
    .filter((word) => word.length >= minWordLength)
    .join(' ')
}
