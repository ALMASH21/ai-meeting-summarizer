/**
 * Error hierarchy + response shaping.
 *
 * Rules:
 *   - `AppError` subclasses are OPERATIONAL errors: they are expected (bad
 *     request, unauthorised, not found...) and their message is safe to send
 *     to the client.
 *   - Anything else (TypeError, mongoose driver error, ...) is a BUG: the
 *     centralized error handler logs it fully but replies with a generic
 *     500 message so stack traces / collection names never leak.
 */

/** Maps a status code to a stable, machine-readable error code. */
function defaultCode(statusCode) {
  const map = {
    400: 'bad_request',
    401: 'unauthorized',
    403: 'forbidden',
    404: 'not_found',
    409: 'conflict',
    413: 'payload_too_large',
    429: 'too_many_requests',
    503: 'service_unavailable',
  };
  return map[statusCode] || 'internal_error';
}

class AppError extends Error {
  constructor(message, statusCode = 500, code, details) {
    super(message);
    this.statusCode = statusCode;
    this.code = code || defaultCode(statusCode);
    this.details = details; // optional per-field validation messages
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

class BadRequestError extends AppError {
  constructor(message = 'Bad request', details) {
    super(message, 400, 'bad_request', details);
  }
}

/** 400 used specifically for request validation failures. */
class ValidationError extends AppError {
  constructor(details, message = 'Request validation failed') {
    super(message, 400, 'validation_error', details);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 401, 'unauthorized');
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'You do not have access to this resource') {
    super(message, 403, 'forbidden');
  }
}

/**
 * NOTE: ownership misses also use 404 (not 403) so one user can never probe
 * another user's private meeting IDs - the response is identical to "does not
 * exist". See meetingService.js.
 */
class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details) {
    super(message, 404, 'not_found', details);
  }
}

class ConflictError extends AppError {
  constructor(message = 'Resource already exists', details) {
    super(message, 409, 'conflict', details);
  }
}

class TooManyRequestsError extends AppError {
  constructor(message = 'Too many requests, please try again later') {
    super(message, 429, 'too_many_requests');
  }
}

class ServiceUnavailableError extends AppError {
  constructor(message = 'Service temporarily unavailable') {
    super(message, 503, 'service_unavailable');
  }
}

class InternalError extends AppError {
  constructor(message = 'Something went wrong') {
    super(message, 500, 'internal_error');
  }
}

/** Uniform success envelope: { success: true, data, meta? } */
function ok(res, data, meta, statusCode = 200) {
  return res.status(statusCode).json({ success: true, data, ...(meta ? { meta } : {}) });
}

module.exports = {
  AppError,
  BadRequestError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  TooManyRequestsError,
  ServiceUnavailableError,
  InternalError,
  ok,
};
