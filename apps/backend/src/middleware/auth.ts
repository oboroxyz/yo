/**
 * Authentication Middleware
 *
 * Provides JWT token verification and X-User-Address fallback for development.
 */

import { createMiddleware } from 'hono/factory'
import { verify } from 'hono/jwt'
import type { CloudflareBindings } from '../types/env'
import { formatError } from '../utils/response'

/**
 * Ethereum address validation regex
 */
const ETH_ADDRESS_REGEX = /^0x[a-fA-F0-9]{40}$/

/**
 * Validates Ethereum address format
 */
function isValidEthereumAddress(address: string): boolean {
  return ETH_ADDRESS_REGEX.test(address)
}

/**
 * Authentication middleware
 *
 * Verifies JWT tokens from Authorization header or falls back to X-User-Address
 * header for development purposes.
 *
 * Sets `userAddress` in context on successful authentication.
 */
export const authMiddleware = createMiddleware<{ Bindings: CloudflareBindings }>(async (c, next) => {
  const authHeader = c.req.header('Authorization')
  const userAddressHeader = c.req.header('X-User-Address')

  let resolvedAddress: string | null = null

  // Try JWT authentication first
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.substring(7) // Remove 'Bearer ' prefix

    try {
      // Get JWT secret from Secrets Store
      const jwtSecret = await c.env.JWT_SECRET.get()
      if (!jwtSecret) {
        console.error('[Auth] JWT_SECRET not configured in Secrets Store')
        return c.json(formatError('Authentication service unavailable', 500), 500)
      }

      // Verify JWT token with secret from Secrets Store
      const payload = await verify(token, jwtSecret)

      // Extract address from payload
      if (payload.address && typeof payload.address === 'string') {
        resolvedAddress = payload.address.toLowerCase()
      } else {
        return c.json(formatError('Invalid token payload: missing address', 401), 401)
      }
    } catch (_error) {
      // Token verification failed (expired, invalid signature, malformed)
      return c.json(formatError('Invalid or expired token', 401), 401)
    }
  }
  // Fallback to X-User-Address header (for development/testing)
  else if (userAddressHeader) {
    resolvedAddress = userAddressHeader.toLowerCase()
  }
  // No authentication provided
  else {
    return c.json(formatError('Authentication required', 401), 401)
  }

  // Validate Ethereum address format
  if (!isValidEthereumAddress(resolvedAddress)) {
    return c.json(formatError('Invalid Ethereum address format', 400), 400)
  }

  // Set user address in context for downstream handlers
  c.set('userAddress', resolvedAddress)

  await next()
})

/**
 * Get authenticated user address from context
 *
 * Should only be called after authMiddleware has run.
 */
export function getUserAddress(c: any): string {
  return c.get('userAddress') as string
}
