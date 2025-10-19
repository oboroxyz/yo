import { describe, it, expect } from 'vitest';
import { formatError, formatSuccess, formatPaginated, ValidationError } from './response';

describe('Response Formatters', () => {
  describe('formatError', () => {
    it('should format standard error with message', () => {
      const result = formatError('Not found', 404);

      expect(result).toEqual({
        error: 'Not Found',
        message: 'Not found',
        status: 404,
      });
    });

    it('should format validation errors with field details', () => {
      const validationError = new ValidationError('Validation failed', [
        { field: 'email', message: 'Invalid email format' },
        { field: 'password', message: 'Password too short' },
      ]);

      const result = formatError(validationError.message, 400, validationError.fields);

      expect(result).toEqual({
        error: 'Bad Request',
        message: 'Validation failed',
        status: 400,
        fields: [
          { field: 'email', message: 'Invalid email format' },
          { field: 'password', message: 'Password too short' },
        ],
      });
    });

    it('should map 400 status to Bad Request', () => {
      const result = formatError('Invalid input', 400);
      expect(result.error).toBe('Bad Request');
    });

    it('should map 401 status to Unauthorized', () => {
      const result = formatError('No token', 401);
      expect(result.error).toBe('Unauthorized');
    });

    it('should map 403 status to Forbidden', () => {
      const result = formatError('Access denied', 403);
      expect(result.error).toBe('Forbidden');
    });

    it('should map 404 status to Not Found', () => {
      const result = formatError('Resource not found', 404);
      expect(result.error).toBe('Not Found');
    });

    it('should map 409 status to Conflict', () => {
      const result = formatError('Already exists', 409);
      expect(result.error).toBe('Conflict');
    });

    it('should map 429 status to Too Many Requests', () => {
      const result = formatError('Rate limit exceeded', 429);
      expect(result.error).toBe('Too Many Requests');
    });

    it('should map 500 status to Internal Server Error', () => {
      const result = formatError('Something went wrong', 500);
      expect(result.error).toBe('Internal Server Error');
    });
  });

  describe('formatSuccess', () => {
    it('should format successful response with data', () => {
      const data = { id: '123', name: 'Test' };
      const result = formatSuccess(data);

      expect(result).toEqual({
        success: true,
        data: { id: '123', name: 'Test' },
      });
    });

    it('should handle null data', () => {
      const result = formatSuccess(null);

      expect(result).toEqual({
        success: true,
        data: null,
      });
    });
  });

  describe('formatPaginated', () => {
    it('should format paginated response with metadata', () => {
      const items = [
        { id: '1', name: 'Item 1' },
        { id: '2', name: 'Item 2' },
      ];

      const result = formatPaginated(items, 2, 10, 0);

      expect(result).toEqual({
        success: true,
        data: items,
        pagination: {
          limit: 10,
          offset: 0,
          total: 2,
          hasMore: false,
        },
      });
    });

    it('should indicate hasMore when there are more items', () => {
      const items = Array.from({ length: 10 }, (_, i) => ({ id: String(i) }));

      const result = formatPaginated(items, 25, 10, 0);

      expect(result.pagination).toEqual({
        limit: 10,
        offset: 0,
        total: 25,
        hasMore: true,
      });
    });

    it('should calculate hasMore correctly with offset', () => {
      const items = Array.from({ length: 10 }, (_, i) => ({ id: String(i + 10) }));

      const result = formatPaginated(items, 25, 10, 10);

      expect(result.pagination).toEqual({
        limit: 10,
        offset: 10,
        total: 25,
        hasMore: true,
      });
    });

    it('should set hasMore to false on last page', () => {
      const items = Array.from({ length: 5 }, (_, i) => ({ id: String(i + 20) }));

      const result = formatPaginated(items, 25, 10, 20);

      expect(result.pagination).toEqual({
        limit: 10,
        offset: 20,
        total: 25,
        hasMore: false,
      });
    });
  });

  describe('ValidationError', () => {
    it('should create validation error with fields', () => {
      const error = new ValidationError('Validation failed', [
        { field: 'email', message: 'Required' },
      ]);

      expect(error.message).toBe('Validation failed');
      expect(error.fields).toEqual([{ field: 'email', message: 'Required' }]);
      expect(error instanceof Error).toBe(true);
    });
  });
});
