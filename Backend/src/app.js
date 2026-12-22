/**
 * Express application factory.
 *
 * `createApp()` builds the app WITHOUT touching the database or binding a
 * port - tests import it directly and talk to an in-memory MongoDB
 * (see tests/). `server.js` is the only place that connects and listens.
 *
 * Middleware order (each layer sees the result of the previous one):
 *   security headers (helmet) -> CORS -> body parsing -> rate limit
 *   -> routes -> 404 -> centralized error handler
 */
const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const config = require('./config/env');
const cors = require('./middlewares/cors');
const requestId = require('./middlewares/requestId');
const requestLogger = require('./middlewares/requestLogger');
const { apiLimiter } = require('./middlewares/rateLimit');
const { notFoundHandler, errorHandler } = require('./middlewares/errors');
const routes = require('./routes');

function createApp() {
  const app = express();

  // Behind a reverse proxy in production so req.ip is the real client IP
  // (required for correct rate limiting).
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Correlation id first: every log line and response can be traced.
  app.use(requestId);

  // Security headers (CSP left at helmet defaults for an API-only service).
  app.use(helmet());
  app.use(cors);

  // Body parsing with a hard size cap (also enforced by limits.body).
  app.use(express.json({ limit: config.limits.body }));
  app.use(express.urlencoded({ extended: true, limit: config.limits.body }));
  app.use(cookieParser());

  app.use(requestLogger);

  // Global rate limit for every /api route.
  app.use('/api', apiLimiter);

  app.use('/api/v1', routes);

  // 404 -> passed to the error handler so unknown routes share the envelope.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
