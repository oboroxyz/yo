import { MiddlewareHandler } from 'hono';
import type { CloudflareBindings } from '../types/env';

/**
 * Logger middleware - logs request method, path, status code, and response time
 */
export const logger = (): MiddlewareHandler<{ Bindings: CloudflareBindings }> => {
  return async (c, next) => {
    const start = Date.now();
    const { method, url } = c.req;
    const path = new URL(url).pathname;

    await next();

    const end = Date.now();
    const duration = end - start;
    const status = c.res.status;

    console.log(`${method} ${path} ${status} ${duration}ms`);
  };
};
