/**
 * Clip API Routes
 *
 * Handles clip listing and URL entry endpoints.
 */

import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { authMiddleware, getUserAddress } from '../middleware/auth'
import {
  createClip,
  getClipsForUrl,
  getHybridClipByAttestationId,
  getHybridEntryClips,
  getHybridEntryClipsByHash,
  getHybridFeedClips,
  getHybridUserClips,
  searchHybridFeedClips,
  searchHybridUserClips,
  storeUserTags
} from '../services/clip'
import { resolveENSAddress } from '../services/ens'
import type { CloudflareBindings } from '../types/env'
import { formatError, formatSuccess } from '../utils/response'
import { enrichDomainMetadata, enrichMetadata } from '../workers/metadata-enrichment'

/**
 * Query parameter schema for clip listing
 * Supports either userAddress/ensName (for listing user clips) or attestationId (for single clip)
 * meta parameter controls whether to include backend metadata (default: true)
 */
const ClipListQuerySchema = z
  .object({
    userAddress: z
      .string()
      .regex(/^0x[a-fA-F0-9]{40}$/)
      .optional(),
    ensName: z.string().min(1).optional(),
    attestationId: z.string().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
    meta: z.coerce.boolean().default(true),
    search: z
      .string()
      .trim()
      .max(256)
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined))
  })
  .refine((data) => data.userAddress || data.ensName || data.attestationId, {
    message: 'Either userAddress, ensName, or attestationId must be provided'
  })
  .refine(
    (data) => {
      const provided = [data.userAddress, data.ensName, data.attestationId].filter(Boolean)
      return provided.length === 1
    },
    {
      message: 'Only one of userAddress, ensName, or attestationId can be provided'
    }
  )

/**
 * Query parameter schema for feed clips
 */
const FeedQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  meta: z.coerce.boolean().default(true),
  search: z
    .string()
    .trim()
    .max(256)
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined))
})

/**
 * Query parameter schema for entries (clips for a specific URL)
 */
const EntriesQuerySchema = z.object({
  url: z.string().min(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  meta: z.coerce.boolean().default(true)
})

/**
 * Query parameter schema for URL entry clips
 */
const UrlEntryClipsQuerySchema = z.object({
  sortBy: z.enum(['newest', 'oldest', 'popular']).default('newest'),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
})

/**
 * Request body schema for creating a clip
 */
const CreateClipSchema = z.object({
  attestationId: z.string().min(1),
  url: z.string().url(),
  comment: z.string().optional(),
  tags: z.string().optional(),
  force: z.boolean().optional()
})

export const clipRoutes = new Hono<{ Bindings: CloudflareBindings }>()

/**
 * POST /api/clips
 *
 * Create a clip from an EAS attestation.
 * Called by Extension after creating on-chain attestation.
 *
 * Request body:
 * - attestationId: EAS attestation ID (required)
 * - url: URL being clipped (required)
 * - comment: User comment (optional)
 *
 * Authentication: Required (JWT or X-User-Address)
 */
clipRoutes.post('/', authMiddleware, zValidator('json', CreateClipSchema), async (c) => {
  const { attestationId, url, comment, tags, force } = c.req.valid('json')
  const userAddress = getUserAddress(c)

  try {
    const clip = await createClip(c.env.DB, {
      attestationId,
      userAddress,
      url,
      comment,
      tags,
      force
    })

    // Store user tags if provided
    if (tags) {
      await storeUserTags(c.env.DB, userAddress, tags)
    }

    // Trigger background metadata enrichment
    try {
      // Trigger URL metadata enrichment
      c.executionCtx.waitUntil(
        enrichMetadata(
          {
            clipId: clip.id,
            url: clip.url,
            urlHash: clip.url_hash,
            domainHash: clip.domainHash
          },
          c.env.DB
        )
      )

      // If this is a new domain, also trigger domain metadata enrichment
      if (clip.isNewDomain) {
        c.executionCtx.waitUntil(enrichDomainMetadata(clip.domain, clip.domainHash, c.env.DB))
      }
    } catch {
      // ExecutionContext not available (test environment)
      console.log('[Clips] Skipping background metadata enrichment (no ExecutionContext)')
    }

    return c.json(
      formatSuccess({
        clipId: clip.id,
        urlHash: clip.url_hash
      }),
      201
    )
  } catch (error) {
    // Handle duplicate attestation ID
    if (error instanceof Error && error.message.includes('already exists')) {
      return c.json(formatError('Clip with this attestation ID already exists', 409), 409)
    }

    // Handle invalid URL
    if (error instanceof Error && error.message.includes('Invalid URL')) {
      return c.json(formatError(error.message, 400), 400)
    }

    console.error('Error creating clip:', error)
    return c.json(formatError('Failed to create clip', 500), 500)
  }
})

/**
 * GET /api/clips
 *
 * Returns clips based on query parameters:
 * - userAddress: List all clips for a user (with pagination)
 * - ensName: List all clips for an ENS name (resolves to address first)
 * - attestationId: Get a single clip by attestation ID
 * - meta: Include backend metadata (default: true)
 *
 * Query parameters:
 * - userAddress (optional): Ethereum address - returns paginated list
 * - ensName (optional): ENS name (e.g., "vitalik.eth") - returns paginated list
 * - attestationId (optional): EAS attestation ID - returns single clip
 * - limit (default 20): Number of results per page (only for userAddress/ensName)
 * - offset (default 0): Number of results to skip (only for userAddress/ensName)
 * - meta (default true): Include backend metadata enrichment
 *
 * Note: Must provide exactly one of userAddress, ensName, OR attestationId
 *
 * Data Architecture:
 * - Primary: EAS GraphQL (on-chain) - Source of Truth
 * - Secondary: Backend DB metadata - Optional enrichment
 * - meta=true: Returns on-chain + metadata (default)
 * - meta=false: Returns on-chain only
 */
clipRoutes.get('/', zValidator('query', ClipListQuerySchema), async (c) => {
  const { userAddress, ensName, attestationId, limit, offset, meta, search } = c.req.valid('query')

  try {
    // Single clip by attestation ID
    if (attestationId) {
      const clip = await getHybridClipByAttestationId(
        c.env.DB,
        c.env.EAS_GRAPHQL_URL,
        attestationId,
        meta
      )

      if (!clip) {
        return c.json(formatError('Clip not found', 404), 404)
      }

      return c.json(formatSuccess(clip))
    }

    // Resolve ENS name to address if provided
    let resolvedAddress = userAddress
    if (ensName) {
      const address = await resolveENSAddress(ensName, c.env.ETHEREUM_RPC_URL)
      if (!address) {
        return c.json(formatError('ENS name not found or failed to resolve', 404), 404)
      }
      resolvedAddress = address
    }

    // List clips by user address (or resolved ENS address)
    if (resolvedAddress) {
      const clips = search
        ? await searchHybridUserClips(
            c.env.DB,
            c.env.EAS_GRAPHQL_URL,
            c.env.CLIP_SCHEMA_ID,
            resolvedAddress,
            search,
            { limit, offset },
            meta
          )
        : await getHybridUserClips(
            c.env.DB,
            c.env.EAS_GRAPHQL_URL,
            c.env.CLIP_SCHEMA_ID,
            resolvedAddress,
            { limit, offset },
            meta
          )
      return c.json(formatSuccess(clips))
    }

    // This should never happen due to schema validation, but TypeScript needs it
    return c.json(formatError('Either userAddress, ensName, or attestationId must be provided', 400), 400)
  } catch (error) {
    console.error('Error fetching clips:', error)
    return c.json(formatError('Failed to fetch clips', 500), 500)
  }
})

/**
 * GET /api/clips/feed
 *
 * Returns all users' clips (feed), ordered by creation time (newest first).
 * Query parameters: limit, offset, meta
 *
 * Data Architecture:
 * - Primary: EAS GraphQL (on-chain) - Source of Truth
 * - All non-revoked clips from all users
 * - Ordered by createdAt descending (newest first)
 */
clipRoutes.get('/feed', zValidator('query', FeedQuerySchema), async (c) => {
  const { limit, offset, meta, search } = c.req.valid('query')

  try {
    const clips = search
      ? await searchHybridFeedClips(
          c.env.DB,
          c.env.EAS_GRAPHQL_URL,
          c.env.CLIP_SCHEMA_ID,
          search,
          { limit, offset },
          meta
        )
      : await getHybridFeedClips(
          c.env.DB,
          c.env.EAS_GRAPHQL_URL,
          c.env.CLIP_SCHEMA_ID,
          { limit, offset },
          meta
        )

    return c.json(formatSuccess(clips))
  } catch (error) {
    console.error('Error fetching feed clips:', error)
    return c.json(formatError('Failed to fetch feed clips', 500), 500)
  }
})

/**
 * GET /api/clips/entries
 *
 * Returns all clips for a specific URL (entries), from multiple users.
 * Query parameters: url, limit, offset, meta
 *
 * Data Architecture:
 * - Primary: EAS GraphQL (on-chain) - Source of Truth
 * - All non-revoked clips for the specified URL
 * - Shows multiple users who clipped the same URL
 */
clipRoutes.get('/entries', zValidator('query', EntriesQuerySchema), async (c) => {
  const { url, limit, offset, meta } = c.req.valid('query')

  try {
    const clips = await getHybridEntryClips(
      c.env.DB,
      c.env.EAS_GRAPHQL_URL,
      c.env.CLIP_SCHEMA_ID,
      url,
      { limit, offset },
      meta
    )

    return c.json(formatSuccess(clips))
  } catch (error) {
    console.error('Error fetching entry clips:', error)
    return c.json(formatError('Failed to fetch entry clips', 500), 500)
  }
})

/**
 * GET /api/clips/entries/:hash
 *
 * Returns all clips for a specific URL hash (entries), from multiple users.
 * Also returns URL entry metadata (url, title, description, etc.)
 * Query parameters: limit, offset, meta
 *
 * Data Architecture:
 * - Primary: EAS GraphQL (on-chain) - Source of Truth
 * - Secondary: url_entries table for URL and metadata
 * - All non-revoked clips for the specified URL hash
 * - Shows multiple users who clipped the same URL
 */
clipRoutes.get('/entries/:hash', zValidator('query', FeedQuerySchema), async (c) => {
  const urlHash = c.req.param('hash')
  const { limit, offset, meta } = c.req.valid('query')

  try {
    const result = await getHybridEntryClipsByHash(
      c.env.DB,
      c.env.EAS_GRAPHQL_URL,
      c.env.CLIP_SCHEMA_ID,
      urlHash,
      { limit, offset },
      meta
    )

    if (!result.urlEntry) {
      return c.json(formatError('URL entry not found', 404), 404)
    }

    return c.json(formatSuccess(result))
  } catch (error) {
    console.error('Error fetching entry clips by hash:', error)
    return c.json(formatError('Failed to fetch entry clips', 500), 500)
  }
})

/**
 * GET /api/entries/:hash/clips
 *
 * Returns clips for a specific URL with sorting and pagination.
 * Query parameters: sortBy (newest/oldest/popular), limit, offset
 */
clipRoutes.get('/entries/:hash/clips', zValidator('query', UrlEntryClipsQuerySchema), async (c) => {
  const urlHash = c.req.param('hash')
  const { sortBy, limit, offset } = c.req.valid('query')

  try {
    const clips = await getClipsForUrl(c.env.DB, urlHash, {
      sortBy,
      limit,
      offset
    })

    return c.json(formatSuccess(clips))
  } catch (error) {
    console.error('Error fetching clips for URL:', error)
    return c.json(formatError('Failed to fetch clips', 500), 500)
  }
})
