/**
 * Rate limiting.
 *
 * Two limiters:
 *   apiLimiter - generous, applied to /api (protects against scrapers/spikes).
 *   authLimiter - strict, applied to credential endpoints (brute-force
 *                 protection for register/login/Google). 429 uses our envelope.
 *
 * Limits come from .env so they can be tuned per environment without a deploy.
 */
const rateLimit = require('express-rate-limit');
const config = require('../config/env');

const tooMany = (limit) => ({
  success: false,
  error: {
    message: `Too many requests - limit is ${limit} per window. Please try again later.`,
    code: 'too_many_requests',
  },
});

const apiLimiter = rateLimit({
  windowMs: config.limits.rateWindowMs,
  max: config.limits.rateMax,
  standardHeaders: true, // RFC 6585-style RateLimit-* headers
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json(tooMany(config.limits.rateMax)),
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.limits.authRateMax,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (_req, res) =>
    res.status(429).json(tooMany(config.limits.authRateMax)),
});

const passwordResetRequestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: config.limits.passwordResetMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json(tooMany(config.limits.passwordResetMax)),
});

module.exports = { apiLimiter, authLimiter, passwordResetRequestLimiter };
