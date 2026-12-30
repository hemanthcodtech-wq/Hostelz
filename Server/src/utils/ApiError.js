export class ApiError extends Error {
  constructor(statusCode, message, code = 'INTERNAL_ERROR', errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const badRequest = (message, code = 'BAD_REQUEST', errors = []) =>
  new ApiError(400, message, code, errors);

export const unauthorized = (message = 'Authentication required', code = 'UNAUTHORIZED') =>
  new ApiError(401, message, code);

export const forbidden = (message = 'Insufficient permissions', code = 'FORBIDDEN') =>
  new ApiError(403, message, code);

export const notFound = (message = 'Resource not found', code = 'NOT_FOUND') =>
  new ApiError(404, message, code);

export const conflict = (message = 'Resource conflict', code = 'CONFLICT') =>
  new ApiError(409, message, code);

export const unprocessable = (message = 'Validation failed', errors = []) =>
  new ApiError(422, message, 'VALIDATION_ERROR', errors);

export const tooManyRequests = (
  message = 'Too many requests, please try again later',
  code = 'RATE_LIMIT_EXCEEDED'
) => new ApiError(429, message, code);

export const serviceUnavailable = (message = 'Integration not configured', code = 'INTEGRATION_DISABLED') =>
  new ApiError(503, message, code);
