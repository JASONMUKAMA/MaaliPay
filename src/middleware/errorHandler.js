import { logger } from '../utils/logger.js';

export const errorHandler = (err, req, res, next) => {
  logger.error('Error:', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });

  // Don't expose internal errors in production
  const message = process.env.NODE_ENV === 'production' && !err.expose
    ? 'Internal server error'
    : err.message;

  const status = err.status || err.statusCode || 500;

  res.status(status).json({
    error: err.code || 'internal_error',
    message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });
};

export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', expose = true) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.expose = expose;
    Error.captureStackTrace(this, this.constructor);
  }
}

