/**
 * Process entry point: connect to MongoDB, start listening, attach the
 * Socket.IO server, shut down safely.
 *
 * Graceful shutdown: on SIGINT/SIGTERM we
 *   1. close Socket.IO (drops live websockets, flushes nothing pending),
 *   2. stop accepting new HTTP connections (server.close),
 *   3. wait for in-flight requests to finish (bounded by a timeout),
 *   4. close the Mongo connection pool,
 *   5. exit non-zero on failure.
 * This prevents dropped requests and orphaned DB connections on deploy/restart.
 */
const config = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { createApp } = require('./app');
const { createSocketServer } = require('./socket');
const { startQueue, stopQueue } = require('./services/queue');
const { startRealtime, stopRealtime } = require('./services/realtime');
const logger = require('./utils/logger');

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function main() {
  await connectDB();

  // Phase 4/6 infrastructure. With QUEUE_DRIVER=bullmq this fails fast if
  // Redis is unreachable; with inline it is a no-op.
  await startRealtime();
  await startQueue();

  const app = createApp();
  const server = app.listen(config.port, () => {
    logger.info(`Meetly API listening on http://localhost:${config.port} (${config.NODE_ENV})`);
  });

  // Socket.IO shares the HTTP server: one port for REST + realtime.
  const io = createSocketServer(server);
  logger.info('Socket.IO server attached (path /socket.io)');

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received - shutting down gracefully`);

    // Force-exit if draining takes longer than the timeout.
    const forceTimer = setTimeout(() => {
      logger.error('Forced shutdown: connections did not drain in time');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceTimer.unref();

    // 1) realtime first so no socket waits on a closing HTTP server
    io.close();

    server.close(async () => {
      try {
        // 2) stop consuming jobs, then the cross-process bus, then MongoDB.
        await stopQueue();
        await stopRealtime();
        await disconnectDB();
        logger.info('Shutdown complete');
        process.exit(0);
      } catch (err) {
        logger.error('Error during shutdown', err);
        process.exit(1);
      }
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // Unhandled rejections are bugs: log the full error and stop the process so
  // a supervisor (or `npm run dev`) restarts it in a known-good state.
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', reason);
    process.exit(1);
  });
}

main().catch((err) => {
  logger.error('Fatal startup error', err);
  process.exit(1);
});
