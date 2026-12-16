/**
 * Realtime event bus.
 *
 * The socket layer and the background worker are deliberately separate
 * processes in production. A worker finishing a transcription must be able to
 * tell the API's connected clients about it, so events travel through one
 * small bus:
 *
 *   publish()   -> local EventEmitter + Redis pub/sub (when enabled)
 *   subscribe() -> receives events from this process AND from other processes
 *
 * Redis is enabled automatically when QUEUE_DRIVER=bullmq (a standalone
 * worker needs it), and can be forced off with REALTIME_REDIS=false. In tests
 * and dev-inline mode it is a plain in-process emitter, so no Redis is needed.
 *
 * Own messages are ignored on the Redis side (origin id) because publish()
 * already emitted them locally; without that guard every event would fire
 * twice in the API process.
 */
const { EventEmitter } = require('node:events');
const crypto = require('node:crypto');
const config = require('../config/env');
const logger = require('../utils/logger');

const bus = new EventEmitter();
bus.setMaxListeners(100);

const ORIGIN = crypto.randomUUID();
let publisher = null;
let subscriber = null;
let started = false;

/** Emit an event for one meeting room to every interested process. */
function publish(meetingId, event, payload) {
  const message = { meetingId, event, payload };
  bus.emit('event', message);

  if (publisher) {
    publisher
      .publish(config.realtime.channel, JSON.stringify({ origin: ORIGIN, ...message }))
      .catch((err) => logger.warn('Realtime publish failed', { message: err.message }));
  }
}

/** @returns {() => void} unsubscribe */
function subscribe(listener) {
  bus.on('event', listener);
  return () => bus.off('event', listener);
}

/** Connect the Redis bridge (no-op when REALTIME redis is not configured). */
async function startRealtime() {
  if (started || !config.realtime.redisUrl) return;
  started = true;

  // Lazy require so inline/dev/test runs never load ioredis.
  // eslint-disable-next-line global-require
  const IORedis = require('ioredis');
  const options = { maxRetriesPerRequest: null, lazyConnect: true };

  publisher = new IORedis(config.realtime.redisUrl, options);
  subscriber = new IORedis(config.realtime.redisUrl, options);

  try {
    await Promise.all([publisher.connect(), subscriber.connect()]);
    await subscriber.subscribe(config.realtime.channel);
  } catch (err) {
    await stopRealtime();
    throw new Error(`[realtime] Redis connection failed: ${err.message}`);
  }

  subscriber.on('message', (channel, raw) => {
    if (channel !== config.realtime.channel) return;
    try {
      const message = JSON.parse(raw);
      if (message.origin === ORIGIN) return; // already emitted locally
      bus.emit('event', {
        meetingId: message.meetingId,
        event: message.event,
        payload: message.payload,
      });
    } catch (err) {
      logger.warn('Ignoring malformed realtime message', { message: err.message });
    }
  });

  logger.info('Realtime Redis bridge connected', { channel: config.realtime.channel });
}

async function stopRealtime() {
  const clients = [publisher, subscriber];
  publisher = null;
  subscriber = null;
  started = false;

  await Promise.all(
    clients.map(async (client) => {
      if (!client) return;
      try {
        await client.quit();
      } catch {
        client.disconnect();
      }
    })
  );
}

module.exports = { publish, subscribe, startRealtime, stopRealtime, ORIGIN };
