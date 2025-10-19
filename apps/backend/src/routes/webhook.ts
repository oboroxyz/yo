/**
 * Webhook Routes
 *
 * Handles EAS (Ethereum Attestation Service) webhook events for bookmark creation.
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import type { CloudflareBindings } from '../types/env';
import { createBookmark } from '../services/bookmark';
import { getUserProfile, createUserProfile } from '../services/user-profile';
import { formatSuccess, formatError } from '../utils/response';
import { enrichMetadata } from '../workers/metadata-enrichment';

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
    tags: z.string().optional(),
  }),
  timestamp: z.number(),
});

export const webhookRoutes = new Hono<{ Bindings: CloudflareBindings }>();

/**
 * POST /webhook/eas
 *
 * Receives EAS attestation webhooks and creates bookmarks.
 * Creates user profile if needed and triggers background processing.
 */
webhookRoutes.post(
  '/eas',
  zValidator('json', EASWebhookSchema),
  async (c) => {
    const payload = c.req.valid('json');

    try {
      // Check if user profile exists, create if not
      let userProfile = await getUserProfile(c.env.DB, payload.attester);

      if (!userProfile) {
        // Create user profile with address only (ENS resolution can happen in background)
        userProfile = await createUserProfile(c.env.DB, {
          userAddress: payload.attester,
          ensName: null,
          ensAvatar: null,
        });

        console.log(`Created user profile for ${payload.attester}`);
      }

      // Create bookmark
      const bookmark = await createBookmark(c.env.DB, {
        attestationId: payload.attestationId,
        userAddress: payload.attester,
        url: payload.data.url,
        comment: payload.data.comment,
      });

      console.log(`Created bookmark ${bookmark.id} from attestation ${payload.attestationId}`);

      // Trigger background metadata enrichment using ctx.waitUntil()
      // In test environment, executionCtx may not be available - skip background processing
      try {
        c.executionCtx.waitUntil(
          enrichMetadata(
            {
              bookmarkId: bookmark.id,
              url: bookmark.url,
              urlHash: bookmark.url_hash,
            },
            c.env.DB,
            c.env.AI
          )
        );
      } catch {
        // ExecutionContext not available (test environment)
        console.log('[Webhook] Skipping background metadata enrichment (no ExecutionContext)');
      }

      // TODO: Trigger ENS resolution in background if profile has no ENS data

      return c.json(
        formatSuccess({
          bookmarkId: bookmark.id,
          urlHash: bookmark.url_hash,
        }),
        201
      );
    } catch (error) {
      // Handle duplicate attestation ID
      if (error instanceof Error && error.message.includes('already exists')) {
        return c.json(
          formatError('Bookmark with this attestation ID already exists', 409),
          409
        );
      }

      // Handle invalid URL
      if (error instanceof Error && error.message.includes('Invalid URL')) {
        return c.json(formatError(error.message, 400), 400);
      }

      // Log and return generic error
      console.error('Webhook processing error:', error);
      return c.json(
        formatError('Failed to process webhook', 500),
        500
      );
    }
  }
);
