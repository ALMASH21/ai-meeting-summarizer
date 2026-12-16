/**
 * CORS setup.
 *
 * `origin` comes from CORS_ORIGIN (comma separated). In development an empty
 * value falls back to `*`. In production an empty list means "no cross-origin
 * access allowed" - a missing config then fails closed instead of wide open.
 */
const cors = require('cors');
const config = require('../config/env');
const { ForbiddenError } = require('../utils/errors');

const allowlist = Array.isArray(config.cors.origin) ? config.cors.origin : null;

const corsOptions = {
  origin: allowlist
    ? (origin, callback) => {
        // No Origin header = same-origin tools (curl, server-to-server).
        if (!origin || allowlist.includes(origin)) return callback(null, true);
        // A typed error keeps the standard JSON envelope (403, not a 500).
        return callback(new ForbiddenError(`CORS origin not allowed: ${origin}`));
      }
    : '*',
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: config.cors.credentials && allowlist !== null,
  maxAge: 600,
};

module.exports = cors(corsOptions);
