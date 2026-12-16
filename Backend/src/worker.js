/**
 * Standalone background worker (Phase 4).
 *
 *   QUEUE_DRIVER=bullmq npm run worker
 *
 * The API process starts an in-process worker by default, which is enough for
 * a single-instance deployment. This entry point lets you scale processing
 * independently (more CPU for transcription/AI, separate from HTTP traffic).
 * Realtime events reach the API's sockets through Redis pub/sub.
 *
 * Requires BullMQ: an `inline` queue is process-local, so a separate worker
 * could never see the API's jobs.
 */
const config = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { startQueue, stopQueue } = require('./services/queue');
const { startRealtime, stopRealtime } = require('./services/realtime');
const logger = require('./utils/logger');

async function main() {
  if (config.queue.driver !== 'bullmq') {
    throw new Error(
      'Standalone worker requires QUEUE_DRIVER=bullmq (inline jobs live in the API process)'
    );
  }

  await connectDB();
  await startRealtime();
  await startQueue();
  logger.info('Meetly worker ready', { queue: config.queue.name });

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received - worker shutting down`);

    try {
      await stopQueue();
      await stopRealtime();
      await disconnectDB();
      logger.info('Worker shutdown complete');
      process.exit(0);
    } catch (err) {
      logger.error('Worker shutdown failed', err);
      process.exit(1);
    }
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error('Fatal worker startup error', err);
  process.exit(1);
});
