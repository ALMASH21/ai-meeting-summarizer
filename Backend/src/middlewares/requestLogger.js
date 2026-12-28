/**
 * Structured request logging + basic metrics (Phase 6).
 *
 * One line per completed request with method, path, status, duration and the
 * correlation id. The logger already redacts secrets; we still avoid logging
 * request bodies entirely.
 */
const logger = require('../utils/logger');
const metrics = require('../utils/metrics');

function requestLogger(req, res, next) {
  const startedAt = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    metrics.inc('http_requests_total');
    if (res.statusCode >= 500) metrics.inc('http_errors_total');

    // Auth diagnostics: booleans only, never cookie/token values.
    const isAuthRequest = req.originalUrl.startsWith('/api/v1/auth');
    const authMeta =
      isAuthRequest || res.statusCode === 401
        ? {
            hasSessionCookie: Boolean(req.cookies?.meetly_token),
            hasBearerToken: Boolean(req.headers.authorization?.startsWith('Bearer ')),
            origin: req.headers.origin,
          }
        : {};

    logger.info('HTTP request', {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Math.round(durationMs * 10) / 10,
      userId: req.user?.id,
      ...authMeta,
    });
  });

  next();
}

module.exports = requestLogger;
