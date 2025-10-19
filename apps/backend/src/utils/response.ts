/**
 * Response formatting utilities for consistent API responses
 */

/**
 * Validation error with field-level details
 */
export class ValidationError extends Error {
  constructor(
    message: string,
    public fields: Array<{ field: string; message: string }>
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

/**
 * Map HTTP status codes to error names
 */
const statusToErrorName: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

/**
 * Format error response
 */
export function formatError(
  message: string,
  status: number,
  fields?: Array<{ field: string; message: string }>
) {
  const error = statusToErrorName[status] || 'Error';

  const response: {
    error: string;
    message: string;
    status: number;
    fields?: Array<{ field: string; message: string }>;
  } = {
    error,
    message,
    status,
  };

  if (fields && fields.length > 0) {
    response.fields = fields;
  }

  return response;
}

/**
 * Format successful response
 */
export function formatSuccess<T>(data: T) {
  return {
    success: true,
    data,
  };
}

/**
 * Format paginated response
 */
export function formatPaginated<T>(
  items: T[],
  total: number,
  limit: number,
  offset: number
) {
  return {
    success: true,
    data: items,
    pagination: {
      limit,
      offset,
      total,
      hasMore: offset + items.length < total,
    },
  };
}
