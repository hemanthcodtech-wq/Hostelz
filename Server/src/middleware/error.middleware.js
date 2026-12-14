import env from '../config/env.js';
import logger from '../utils/logger.js';
import { ApiError } from '../utils/ApiError.js';

export function errorMiddleware(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let code = err.code || 'INTERNAL_ERROR';
  let errors = err.errors || [];

  if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_IDENTIFIER';
    message = `Invalid ${err.path || 'identifier'} format`;
  } else if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_RESOURCE';
    const fields = Object.keys(err.keyPattern || {});
    message = fields.length ? `${fields.join(', ')} already exists` : 'Duplicate resource';
  } else if (err.name === 'ValidationError') {
    statusCode = 422;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    code = 'UPLOAD_ERROR';
    message = err.message;
  }

  if (statusCode >= 500) {
    logger.error('Unhandled API error', {
      path: req.originalUrl,
      method: req.method,
      error: err.message,
      stack: env.NODE_ENV !== 'production' ? err.stack : undefined,
    });
  }

  if (!(err instanceof ApiError) && statusCode === 500 && env.NODE_ENV === 'production') {
    message = 'Internal server error';
  }

  return res.status(statusCode).json({
    success: false,
    message,
    code,
    errors,
  });
}
