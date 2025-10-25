/**
 * Webhook Routes
 *
 * Handles EAS (Ethereum Attestation Service) webhook events for clip creation.
 */

import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { createClip } from '../services/clip'
import { createUserProfile, getUserProfile } from '../services/user-profile'
import type { CloudflareBindings } from '../types/env'
import { formatError, formatSuccess } from '../utils/response'
import { enrichMetadata } from '../workers/metadata-enrichment'

/**
 * EAS Webhook payload schema
 */
const EASWebhookSchema = z.object({
  attestationId: z.string().min(1),
  attester: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  recipient: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  data: z.object({
    url: z.string().url(),
    comment: z.string().optional(),
    tags: z.string().optional()
  }),
  timestamp: z.number()
})

export const webhookRoutes = new Hono<{ Bindings: CloudflareBindings }>()

/**
 * POST /webhook/eas
 *
 * Receives EAS attestation webhooks and creates clips.
 * Creates user profile if needed and triggers background processing.
 *
 * NOTE: This endpoint is reserved for future integration with The Graph or other
 * indexing services. Currently, clips are created via POST /api/clips by the Extension
 * after on-chain attestation.
 */
webhookRoutes.post('/eas', zValidator('json', EASWebhookSchema), async (c) => {
  const payload = c.req.valid('json')

  try {
    // Check if user profile exists, create if not
    let userProfile = await getUserProfile(c.env.DB, payload.attester)

    if (!userProfile) {
      // Create user profile with address only (ENS resolution can happen in background)
      userProfile = await createUserProfile(c.env.DB, {
        userAddress: payload.attester,
        ensName: null,
        ensAvatar: null
      })

      console.log(`Created user profile for ${payload.attester}`)
    }

    // Create clip
    const clip = await createClip(c.env.DB, {
      attestationId: payload.attestationId,
      userAddress: payload.attester,
      url: payload.data.url,
      comment: payload.data.comment,
      tags: payload.data.tags
    })

    console.log(`Created clip ${clip.id} from attestation ${payload.attestationId}`)

    // Trigger background metadata enrichment using ctx.waitUntil()
    // In test environment, executionCtx may not be available - skip background processing
    try {
      // Get domain_hash from url_entries
      const urlEntry = await c.env.DB.prepare('SELECT domain_hash FROM url_entries WHERE url_hash = ?')
        .bind(clip.url_hash)
        .first<{ domain_hash: string }>()

      if (urlEntry) {
        c.executionCtx.waitUntil(
          enrichMetadata(
            {
              clipId: clip.id,
              url: clip.url,
              urlHash: clip.url_hash,
              domainHash: urlEntry.domain_hash,
              tags: clip.tags || undefined
            },
            c.env.DB,
            c.env.AI
          )
        )
      }
    } catch {
      // ExecutionContext not available (test environment)
      console.log('[Webhook] Skipping background metadata enrichment (no ExecutionContext)')
    }

    // TODO: Trigger ENS resolution in background if profile has no ENS data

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

    // Log and return generic error
    console.error('Webhook processing error:', error)
    return c.json(formatError('Failed to process webhook', 500), 500)
  }
})
