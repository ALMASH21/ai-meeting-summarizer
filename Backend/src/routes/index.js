/**
 * API v1 router.
 *
 * Mounted as `/api/v1` in app.js. Order matters here:
 *   health (unauthenticated) -> rate-limited auth -> everything else.
 */
const mongoose = require('mongoose');
const router = require('express').Router();
const config = require('../config/env');
const { apiLimiter, authLimiter } = require('../middlewares/rateLimit');
const { protect } = require('../middlewares/auth');
const { queueStatus } = require('../services/queue');
const metrics = require('../utils/metrics');
const authRoutes = require('./auth.routes');
const meetingRoutes = require('./meeting.routes');

/** Liveness/readiness probe - cheap, unauthenticated, no job side effects. */
router.get('/health', (_req, res) => {
  const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      uptime: Math.round(process.uptime()),
      version: '1.0.0',
      dependencies: {
        mongo: dbStates[mongoose.connection.readyState] || 'unknown',
        queue: queueStatus(),
        storage: config.storage.driver,
        stt: config.stt.provider,
        ai: config.ai.provider,
      },
    },
  });
});

/** Aggregate counters for monitoring (authenticated, no user data). */
router.get('/metrics', protect, (_req, res) => {
  res.status(200).json({ success: true, data: metrics.snapshot() });
});

router.use('/auth', authLimiter, authRoutes);
router.use('/meetings', meetingRoutes);

module.exports = router;
