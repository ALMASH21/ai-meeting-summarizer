/**
 * Request validation middleware.
 *
 * Route files declare their `express-validator` chains, then call `validate`.
 * The chains only COLLECT errors; this middleware is the single place that
 * turns them into a 400 response with per-field details, so every endpoint
 * fails identically:
 *
 *   { success: false, error: { code: "validation_error",
 *     details: [{ field: "body.email", message: "Enter a valid email" }] } }
 */
const { validationResult } = require('express-validator');
const { ValidationError } = require('../utils/errors');

function validate(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const details = result.array().map((e) => ({
    field: e.path ? `${e.location}.${e.path}` : e.location,
    message: e.msg,
  }));

  return next(new ValidationError(details));
}

module.exports = validate;
