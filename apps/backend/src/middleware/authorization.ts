/**
 * Authorization Middleware
 *
 * Provides resource ownership verification for protected operations.
 */

import { createMiddleware } from 'hono/factory';
import type { CloudflareBindings } from '../types/env';
import { formatError } from '../utils/response';

/**
 * Middleware factory for resource ownership verification
 *
 * @param tableName - Database table to query
 * @param getResourceId - Function to extract resource ID from context
 * @returns Middleware that verifies user owns the resource
 *
 * @example
 * ```typescript
 * app.use(
 *   '/collections/:id/*',
 *   requireOwnership('collections', (c) => c.req.param('id'))
 * );
 * ```
 */
export function requireOwnership(
  tableName: string,
  getResourceId: (c: any) => string
) {
  return createMiddleware<{ Bindings: CloudflareBindings }>(async (c, next) => {
    const userAddress = c.get('userAddress') as string;
    const resourceId = getResourceId(c);

    if (!userAddress) {
      return c.json(
        formatError('Authentication required', 401),
        401
      );
    }

    try {
      // Query database to check resource ownership
      const resource = await c.env.DB.prepare(
        `SELECT id, user_address FROM ${tableName} WHERE id = ?`
      )
        .bind(resourceId)
        .first<{ id: string; user_address: string }>();

      // Resource not found
      if (!resource) {
        return c.json(formatError('Resource not found', 404), 404);
      }

      // Verify ownership (case-insensitive comparison)
      if (resource.user_address.toLowerCase() !== userAddress.toLowerCase()) {
        return c.json(
          formatError('You do not have permission to access this resource', 403),
          403
        );
      }

      // Ownership verified - continue to handler
      await next();
    } catch (error) {
      console.error('Error verifying resource ownership:', error);
      return c.json(
        formatError('Failed to verify resource ownership', 500),
        500
      );
    }
  });
}

/**
 * Validates Ethereum address format
 *
 * @param address - Address to validate
 * @returns true if valid Ethereum address
 */
export function isValidEthereumAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}
