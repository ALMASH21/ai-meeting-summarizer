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
const { setSessionCookie } = require('../utils/sessionCookie');

/** POST /api/v1/auth/register */
const register = asyncHandler(async (req, res) => {
  const { user, token } = await authService.register(req.body);
  setSessionCookie(res, token);
  return ok(res, { user, token }, undefined, 201);
});

/** POST /api/v1/auth/login */
const login = asyncHandler(async (req, res) => {
  const { user, token } = await authService.login(req.body);
  setSessionCookie(res, token);
  return ok(res, { user, token });
});

/** POST /api/v1/auth/google */
const google = asyncHandler(async (req, res) => {
  const { user, token } = await authService.loginWithGoogle(req.body.credential);
  setSessionCookie(res, token);
  return ok(res, { user, token });
});

/** POST /api/v1/auth/forgot-password */
const forgotPassword = asyncHandler(async (req, res) => {
  const result = await authService.requestPasswordReset(req.body.email);
  return ok(res, result, undefined, 202);
});

/** POST /api/v1/auth/reset-password */
const resetPassword = asyncHandler(async (req, res) => {
  const result = await authService.resetPassword(req.body);
  return ok(res, result);
});

/** GET /api/v1/auth/me  (protected - req.user set by middleware) */
const me = asyncHandler(async (req, res) => {
  const { user } = await authService.me(req.user);
  return ok(res, { user });
});

module.exports = { register, login, google, forgotPassword, resetPassword, me };
