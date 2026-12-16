/**
 * Auth controller - thin HTTP adapter.
 *
 * Only three jobs here: read the (already validated) input, call the service,
 * shape the HTTP response. No business rules, no mongoose, no bcrypt - those
 * live in authService.js.
 */
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/errors');
const authService = require('../services/authService');

/** POST /api/v1/auth/register */
const register = asyncHandler(async (req, res) => {
  const { user, token } = await authService.register(req.body);
  return ok(res, { user, token }, undefined, 201);
});

/** POST /api/v1/auth/login */
const login = asyncHandler(async (req, res) => {
  const { user, token } = await authService.login(req.body);
  return ok(res, { user, token });
});

/** GET /api/v1/auth/me  (protected - req.user set by middleware) */
const me = asyncHandler(async (req, res) => {
  const { user } = await authService.me(req.user);
  return ok(res, { user });
});

module.exports = { register, login, me };
