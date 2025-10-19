/**
 * Tag Processing
 *
 * Inline tag extraction, AI categorization, and storage.
 * Called from metadata enrichment within the same execution context.
 */

import type { D1Database } from '@cloudflare/workers-types';
import type { Ai } from '@cloudflare/workers-types';

/**
 * Tag processing job parameters
 */
export interface TagProcessingJob {
  bookmarkId: string;
  title: string | null;
  description: string | null;
  keywords: string[];
  userTags: string[];
}

/**
 * Tag source type
 */
export type TagSource = 'user' | 'auto' | 'social';

/**
 * Extract keywords from title and description
 */
function extractKeywords(title: string | null, description: string | null): string[] {
  const text = [title || '', description || ''].join(' ').toLowerCase();

  if (!text.trim()) {
    return [];
  }

  // Simple keyword extraction: split by spaces and filter common words
  const commonWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'be', 'have',
    'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should', 'could',
    'may', 'might', 'must', 'can', 'this', 'that', 'these', 'those',
  ]);

  const words = text
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 2 && !commonWords.has(word))
    .slice(0, 10); // Limit to 10 keywords

  // Remove duplicates
  return [...new Set(words)];
}

/**
 * Use Cloudflare AI to suggest tags based on content
 */
async function suggestTagsWithAI(
  ai: Ai,
  title: string | null,
  description: string | null,
  keywords: string[]
): Promise<string[]> {
  try {
    const content = [
      title || '',
      description || '',
      keywords.join(', '),
    ].filter(Boolean).join('. ');

    if (!content.trim()) {
      return [];
    }

    const prompt = `Analyze this content and suggest 3-5 relevant topic tags (single words or hyphenated phrases). Content: "${content.slice(0, 500)}". Return only comma-separated tags, no explanations.`;

    const response = await ai.run('@cf/meta/llama-2-7b-chat-int8', {
      prompt,
    }) as { response: string };

    if (!response || !response.response) {
      return [];
    }

    // Parse AI response (comma-separated tags)
    const tags = response.response
      .toLowerCase()
      .split(',')
      .map(tag => tag.trim().replace(/[^\w-]/g, ''))
      .filter(tag => tag.length > 0 && tag.length < 50)
      .slice(0, 5); // Limit to 5 AI suggestions

    return tags;
  } catch (error) {
    console.warn('[TagProcessing] AI suggestion failed:', error);
    return []; // Non-fatal - fallback to extracted keywords only
  }
}

/**
 * Store a tag in the database (upsert with usage count increment)
 */
async function storeTag(
  db: D1Database,
  tagName: string,
  source: TagSource
): Promise<number | null> {
  try {
    const result = await db
      .prepare(
        `
        INSERT INTO tags (name, category, usage_count)
        VALUES (?, ?, 1)
        ON CONFLICT (name) DO UPDATE SET usage_count = usage_count + 1
        RETURNING id
      `
      )
      .bind(tagName, source)
      .first<{ id: number }>();

    return result?.id || null;
  } catch (error) {
    console.error(`[TagProcessing] Failed to store tag "${tagName}":`, error);
    return null;
  }
}

/**
 * Link a tag to a bookmark
 */
async function linkTagToBookmark(
  db: D1Database,
  bookmarkId: string,
  tagId: number,
  source: TagSource,
  confidence: number = 1.0
): Promise<void> {
  try {
    await db
      .prepare(
        `
        INSERT INTO bookmark_tags (bookmark_id, tag_id, source, confidence)
        VALUES (?, ?, ?, ?)
        ON CONFLICT DO NOTHING
      `
      )
      .bind(bookmarkId, tagId, source, confidence)
      .run();
  } catch (error) {
    console.error('[TagProcessing] Failed to link tag to bookmark:', error);
    // Non-fatal - continue processing other tags
  }
}

/**
 * Main tag processing function
 *
 * Called inline from metadata enrichment. Extracts keywords, uses AI for
 * categorization, and stores tags with source tracking.
 */
export async function processTags(
  job: TagProcessingJob,
  db: D1Database,
  ai: Ai
): Promise<void> {
  try {
    console.log(`[TagProcessing] Starting for bookmark ${job.bookmarkId}`);

    // Combine all tag sources
    const allTags: Array<{ name: string; source: TagSource; confidence: number }> = [];

    // 1. User-provided tags (highest priority)
    for (const tag of job.userTags) {
      allTags.push({ name: tag.toLowerCase(), source: 'user', confidence: 1.0 });
    }

    // 2. Auto-extracted keywords
    const autoKeywords = job.keywords.length > 0
      ? job.keywords
      : extractKeywords(job.title, job.description);

    for (const keyword of autoKeywords) {
      allTags.push({ name: keyword.toLowerCase(), source: 'auto', confidence: 0.8 });
    }

    // 3. AI-suggested tags (best-effort)
    const aiTags = await suggestTagsWithAI(ai, job.title, job.description, autoKeywords);
    for (const tag of aiTags) {
      allTags.push({ name: tag, source: 'social', confidence: 0.6 });
    }

    // Remove duplicates (keep highest confidence)
    const uniqueTags = new Map<string, { source: TagSource; confidence: number }>();
    for (const tag of allTags) {
      const existing = uniqueTags.get(tag.name);
      if (!existing || tag.confidence > existing.confidence) {
        uniqueTags.set(tag.name, { source: tag.source, confidence: tag.confidence });
      }
    }

    // Store tags and create relationships
    for (const [tagName, { source, confidence }] of uniqueTags) {
      const tagId = await storeTag(db, tagName, source);
      if (tagId) {
        await linkTagToBookmark(db, job.bookmarkId, tagId, source, confidence);
      }
    }

    console.log(`[TagProcessing] Completed for bookmark ${job.bookmarkId}. Processed ${uniqueTags.size} tags.`);
  } catch (error) {
    console.error(`[TagProcessing] Failed for bookmark ${job.bookmarkId}:`, error);
    // Non-fatal - tag processing failures should not break metadata enrichment
  }
}
