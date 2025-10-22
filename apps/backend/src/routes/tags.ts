/**
 * Tag API Routes
 *
 * Handles tag suggestion endpoints.
 */

import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import type { CloudflareBindings } from '../types/env'
import { formatError, formatSuccess } from '../utils/response'

/**
 * Query parameter schema for tag suggestions
 */
const TagSuggestQuerySchema = z.object({
  userAddress: z
    .string()
    .regex(/^0x[a-fA-F0-9]{40}$/)
    .describe('Ethereum address of the user'),
  title: z.string().optional().describe('Page title for content-based suggestions'),
  description: z.string().optional().describe('Page description for content-based suggestions'),
  keywords: z.string().optional().describe('Page keywords for content-based suggestions'),
  limit: z.coerce.number().int().min(1).max(20).default(10).describe('Maximum number of suggestions')
})

export const tagRoutes = new Hono<{ Bindings: CloudflareBindings }>()

/**
 * GET /api/tags/suggest
 *
 * Returns tag suggestions for a user.
 *
 * Logic:
 * 1. If user has existing tags, return their most-used tags
 * 2. If no user history, extract keywords from title/description/keywords
 *
 * Query parameters:
 * - userAddress (required): Ethereum address
 * - title (optional): Page title
 * - description (optional): Page description
 * - keywords (optional): Page keywords
 * - limit (default 10): Maximum number of suggestions
 */
tagRoutes.get('/suggest', zValidator('query', TagSuggestQuerySchema), async (c) => {
  const { userAddress, title, description, keywords, limit } = c.req.valid('query')

  try {
    // First, try to get user's existing tags
    const userTags = await c.env.DB.prepare(
      `SELECT tag, usage_count
       FROM user_tags
       WHERE user_address = ?
       ORDER BY usage_count DESC, last_used_at DESC
       LIMIT ?`
    )
      .bind(userAddress, limit)
      .all<{ tag: string; usage_count: number }>()

    // If user has tag history, return those suggestions
    if (userTags.results.length > 0) {
      const suggestions = userTags.results.map((row) => ({
        tag: row.tag,
        source: 'history' as const,
        usageCount: row.usage_count
      }))

      return c.json(formatSuccess({ suggestions }))
    }

    // No user history - extract keywords from content metadata
    const contentSuggestions: string[] = []

    // Extract from keywords (comma-separated)
    if (keywords) {
      const keywordList = keywords
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter((k) => k.length > 0 && k.length <= 50)
      contentSuggestions.push(...keywordList)
    }

    // Extract meaningful words from title
    if (title && contentSuggestions.length < limit) {
      const titleWords = extractKeywords(title)
      contentSuggestions.push(...titleWords)
    }

    // Extract meaningful words from description
    if (description && contentSuggestions.length < limit) {
      const descWords = extractKeywords(description)
      contentSuggestions.push(...descWords)
    }

    // Remove duplicates and limit
    const uniqueSuggestions = [...new Set(contentSuggestions)].slice(0, limit)

    const suggestions = uniqueSuggestions.map((tag) => ({
      tag,
      source: 'content' as const
    }))

    return c.json(formatSuccess({ suggestions }))
  } catch (error) {
    console.error('Error generating tag suggestions:', error)
    return c.json(formatError('Failed to generate tag suggestions', 500), 500)
  }
})

/**
 * Extract meaningful keywords from text
 *
 * Simple keyword extraction:
 * - Split by whitespace and punctuation
 * - Filter out common words, short words, and long words
 * - Convert to lowercase
 */
function extractKeywords(text: string): string[] {
  // Common stop words to filter out
  const stopWords = new Set([
    'the',
    'a',
    'an',
    'and',
    'or',
    'but',
    'in',
    'on',
    'at',
    'to',
    'for',
    'of',
    'with',
    'by',
    'from',
    'as',
    'is',
    'was',
    'are',
    'were',
    'be',
    'been',
    'being',
    'have',
    'has',
    'had',
    'do',
    'does',
    'did',
    'will',
    'would',
    'could',
    'should',
    'may',
    'might',
    'can',
    'this',
    'that',
    'these',
    'those',
    'i',
    'you',
    'he',
    'she',
    'it',
    'we',
    'they',
    'what',
    'which',
    'who',
    'when',
    'where',
    'why',
    'how'
  ])

  return (
    text
      .toLowerCase()
      // Replace punctuation with spaces
      .replace(/[.,;:!?()[\]{}'"]/g, ' ')
      // Split by whitespace
      .split(/\s+/)
      // Filter meaningful words
      .filter(
        (word) =>
          word.length >= 3 && // At least 3 characters
          word.length <= 30 && // Not too long
          !stopWords.has(word) && // Not a stop word
          /^[a-z0-9-]+$/.test(word) // Only alphanumeric and hyphens
      )
  )
}
