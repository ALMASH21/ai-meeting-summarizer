/**
 * Centralized error handling.
 *
 * Express identifies an error handler by its 4-argument signature - do not
 * remove `next`.
 *
 * Responsibilities:
 *   1. Translate well-known framework/driver errors into AppErrors
 *      (mongoose validation, cast, duplicate key, JWT, JSON body parser).
 *   2. Operational errors -> their real status + message.
 *   3. Programming errors  -> logged in full, answered with an opaque 500 so
 *      stack traces, collection names and driver messages never reach a client.
 *   4. One log line per failure (error level for bugs, warn for expected 4xx).
 */
const config = require('../config/env');
const logger = require('../utils/logger');
const { AppError, NotFoundError } = require('../utils/errors');

/** Normalise third-party errors into our hierarchy. */
function normalize(err) {
  if (err instanceof AppError) return err;

  // Mongoose failed validation -> 400 with field messages.
  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    const error = new AppError('Request validation failed', 400, 'validation_error', details);
    return error;
  }

  // Malformed ObjectId slipped past the repository guard -> 404, not 500.
  if (err.name === 'CastError') {
    return new NotFoundError('Resource not found');
  }

  // Unique index violation (users.email).
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return new AppError(`${field} is already in use`, 409, 'conflict');
  }

  // express.json() body too large.
  if (err.type === 'entity.too.large') {
    return new AppError('Request body is too large', 413, 'payload_too_large');
  }
  if (err.type === 'entity.parse.failed') {
    return new AppError('Malformed JSON body', 400, 'bad_request');
  }

  // Everything else is a bug: hide the message, keep the stack in the log.
  const internal = new AppError('Something went wrong', 500, 'internal_error');
  internal.stack = err.stack || internal.stack;
  internal.original = err;
  return internal;
}

/** 404 for unmatched routes (mounted AFTER the router, BEFORE the handler). */
function notFoundHandler(req, _res, next) {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, _next) {
  const error = normalize(err);
  const status = error.statusCode || 500;

  if (error.isOperational && status < 500) {
    logger.warn('Request failed', {
      method: req.method,
      path: req.originalUrl,
      status,
      code: error.code,
      message: error.message,
    });
  } else {
    logger.error('Unhandled error', {
      method: req.method,
      path: req.originalUrl,
      status,
      message: (error.original || error).message,
      stack: error.stack,
    });
  }

  res.status(status).json({
    success: false,
    error: {
      message: error.message,
      code: error.code,
      ...(error.details ? { details: error.details } : {}),
      // Stack traces only ever appear outside production.
      ...(config.isProduction ? {} : { stack: error.stack?.split('\n').slice(0, 5) }),
    },
  });
}

module.exports = { notFoundHandler, errorHandler, normalize };
