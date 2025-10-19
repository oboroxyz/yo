import { MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import type { CloudflareBindings } from '../types/env';

/**
 * CORS middleware - configures cross-origin resource sharing
 *
 * Supports:
 * - Browser extension origins (chrome-extension://*)
 * - Web app origins (yo-box.app, localhost)
 * - Authentication headers (Authorization, X-User-Address)
 */
export const corsMiddleware = (): MiddlewareHandler<{ Bindings: CloudflareBindings }> => {
  return cors({
    origin: (origin) => {
      // Allow chrome-extension:// origins
      if (origin.startsWith('chrome-extension://')) {
        return origin;
      }

      // Allow configured origins
      const allowedOrigins = [
        'https://yo-box.app',
        'http://localhost:3000',
        'http://localhost:5173',
      ];

      if (allowedOrigins.includes(origin)) {
        return origin;
      }

      // Default to first allowed origin
      return allowedOrigins[0];
    },
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-User-Address'],
    exposeHeaders: ['Content-Length', 'X-Request-Id'],
    maxAge: 600,
    credentials: true,
  });
};
