/**
 * ENS API Routes
 *
 * Handles ENS name resolution endpoints.
 */

import { Hono } from 'hono'
import { z } from 'zod'
import { zValidator } from '@hono/zod-validator'
import { getENSAvatar, resolveENS, resolveENSAddress } from '../services/ens'
import type { CloudflareBindings } from '../types/env'
import { formatError, formatSuccess } from '../utils/response'

/**
 * Query parameter schema for ENS forward resolution (name → address)
 */
const EnsResolveQuerySchema = z.object({
  name: z.string().min(1)
})

/**
 * Query parameter schema for ENS reverse resolution (address → name)
 */
const EnsReverseQuerySchema = z.object({
  address: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid Ethereum address')
})

/**
 * Query parameter schema for ENS avatar
 */
const EnsAvatarQuerySchema = z.object({
  name: z.string().min(1)
})

export const ensRoutes = new Hono<{ Bindings: CloudflareBindings }>()

/**
 * GET /api/ens/resolve
 *
 * Resolves an ENS name to an Ethereum address (forward resolution).
 *
 * Query parameters:
 * - name (required): ENS name (e.g., "vitalik.eth")
 *
 * Returns:
 * - address: Resolved Ethereum address or null if not found
 *
 * Example: GET /api/ens/resolve?name=vitalik.eth
 */
ensRoutes.get('/resolve', zValidator('query', EnsResolveQuerySchema), async (c) => {
  const { name } = c.req.valid('query')

  try {
    const address = await resolveENSAddress(name, c.env.ETHEREUM_RPC_URL)

    if (!address) {
      return c.json(formatError('ENS name not found or failed to resolve', 404), 404)
    }

    return c.json(formatSuccess({ name, address }))
  } catch (error) {
    console.error('Error resolving ENS:', error)
    return c.json(formatError('Failed to resolve ENS name', 500), 500)
  }
})

/**
 * GET /api/ens/reverse
 *
 * Resolves an Ethereum address to an ENS name (reverse resolution).
 *
 * Query parameters:
 * - address (required): Ethereum address (e.g., "0x1234...")
 *
 * Returns:
 * - name: Resolved ENS name or null if not found
 *
 * Example: GET /api/ens/reverse?address=0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045
 */
ensRoutes.get('/reverse', zValidator('query', EnsReverseQuerySchema), async (c) => {
  const { address } = c.req.valid('query')

  try {
    const name = await resolveENS(address, c.env.ETHEREUM_RPC_URL)

    if (!name) {
      return c.json(formatError('ENS name not found for this address', 404), 404)
    }

    return c.json(formatSuccess({ address, name }))
  } catch (error) {
    console.error('Error resolving ENS reverse:', error)
    return c.json(formatError('Failed to resolve ENS name', 500), 500)
  }
})

/**
 * GET /api/ens/avatar
 *
 * Fetches the avatar URL for an ENS name.
 *
 * Query parameters:
 * - name (required): ENS name (e.g., "vitalik.eth")
 *
 * Returns:
 * - avatarUrl: Avatar URL or null if not found
 *
 * Example: GET /api/ens/avatar?name=vitalik.eth
 */
ensRoutes.get('/avatar', zValidator('query', EnsAvatarQuerySchema), async (c) => {
  const { name } = c.req.valid('query')

  try {
    const avatarUrl = await getENSAvatar(name, c.env.ETHEREUM_RPC_URL)

    if (!avatarUrl) {
      return c.json(formatError('Avatar not found for this ENS name', 404), 404)
    }

    return c.json(formatSuccess({ name, avatarUrl }))
  } catch (error) {
    console.error('Error fetching ENS avatar:', error)
    return c.json(formatError('Failed to fetch ENS avatar', 500), 500)
  }
})
