import { Hono } from 'hono';
import type { CloudflareBindings } from '../types/env';

/**
 * Error handler - configures global error handling for the application
 */
export const errorHandler = (app: Hono<{ Bindings: CloudflareBindings }>) => {
  app.onError((err, c) => {
    const { method, url } = c.req;
    const path = new URL(url).pathname;

    const errorMessage = err.message || 'Unknown error';
    const errorStack = err.stack || '';

    // Log error with context in a single formatted message
    const logMessage = `Error handling ${method} ${path}: ${errorMessage}\n${errorStack}`;
    console.error(logMessage);

    // Return error response
    return c.json(
      {
        error: 'Internal Server Error',
        message: errorMessage,
      },
      500
    );
  });
};
