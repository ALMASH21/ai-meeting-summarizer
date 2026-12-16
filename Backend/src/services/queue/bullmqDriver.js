/**
 * BullMQ driver (QUEUE_DRIVER=bullmq - production).
 *
 * Responsibilities:
 *   - one Queue for producers (socket stop, REST summary/retry)
 *   - one Worker for consumers (transcription + summary jobs)
 *   - Redis connections with the settings BullMQ requires
 *   - retries with exponential backoff and deterministic job ids
 *
 * The worker runs IN the API process by default (server.js starts it), but
 * `npm run worker` starts the same processors in a separate process. Realtime
 * events then travel over Redis pub/sub (see services/realtime.js).
 */
const logger = require('../../utils/logger');

class BullmqDriver {
  constructor({ redisUrl, name, concurrency, attempts, backoffMs, jobTimeoutMs }) {
    this.name = 'bullmq';
    this.redisUrl = redisUrl;
    this.queueName = name;
    this.concurrency = Math.max(1, concurrency);
    this.defaultAttempts = Math.max(1, attempts);
    this.defaultBackoffMs = Math.max(0, backoffMs);
    this.jobTimeoutMs = jobTimeoutMs;

    this.handlers = new Map();
    this.queue = null;
    this.worker = null;
    this.queueConnection = null;
    this.workerConnection = null;
    this.startPromise = null;
  }

  process(name, handler) {
    if (typeof handler !== 'function') throw new Error(`No handler for job ${name}`);
    this.handlers.set(name, handler);
    return this;
  }

  async start() {
    if (this.queue && this.worker) return this;
    if (this.startPromise) return this.startPromise;

    this.startPromise = this.#start();
    try {
      await this.startPromise;
      return this;
    } catch (err) {
      this.startPromise = null;
      throw err;
    }
  }

  async #start() {
    // Fail fast with a clear message instead of letting ioredis retry forever
    // and the API accept recordings it can never process.
    await this.#probeRedis();

    // eslint-disable-next-line global-require
    const IORedis = require('ioredis');
    // eslint-disable-next-line global-require
    const { Queue, Worker } = require('bullmq');

    const connectionOptions = { maxRetriesPerRequest: null };
    this.queueConnection = new IORedis(this.redisUrl, connectionOptions);
    this.workerConnection = new IORedis(this.redisUrl, connectionOptions);

    this.queue = new Queue(this.queueName, { connection: this.queueConnection });
    this.worker = new Worker(
      this.queueName,
      async (job) => {
        const handler = this.handlers.get(job.name);
        if (!handler) throw new Error(`No handler registered for job ${job.name}`);
        return handler(job);
      },
      {
        connection: this.workerConnection,
        concurrency: this.concurrency,
        // A job may legitimately run for the transcription/AI timeout.
        lockDuration: Math.max(this.jobTimeoutMs, 30_000) + 30_000,
      }
    );

    this.worker.on('failed', (job, err) => {
      logger.warn('Background job failed', {
        jobId: job?.id,
        name: job?.name,
        attemptsMade: job?.attemptsMade,
        message: err?.message,
      });
    });
    this.worker.on('error', (err) => {
      logger.error('BullMQ worker error', { message: err.message });
    });

    await Promise.all([this.queue.waitUntilReady(), this.worker.waitUntilReady()]);
    logger.info('BullMQ queue ready', {
      queue: this.queueName,
      concurrency: this.concurrency,
    });
  }

  async #probeRedis() {
    // eslint-disable-next-line global-require
    const IORedis = require('ioredis');
    const probe = new IORedis(this.redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 3_000,
      retryStrategy: () => null,
    });

    try {
      await probe.connect();
      await probe.ping();
    } catch (err) {
      throw new Error(
        `[queue] Cannot reach Redis at ${this.redisUrl}: ${err.message}. ` +
          'Start it (docker compose up -d) or set QUEUE_DRIVER=inline.'
      );
    } finally {
      probe.disconnect();
    }
  }

  async add(name, data, opts = {}) {
    await this.start();
    return this.queue.add(name, data, {
      jobId: opts.jobId,
      attempts: Math.max(1, opts.attempts || this.defaultAttempts),
      backoff: {
        type: 'exponential',
        delay: Math.max(0, opts.backoffMs ?? this.defaultBackoffMs),
      },
      removeOnComplete: { age: 3_600, count: 1_000 },
      removeOnFail: { age: 86_400, count: 1_000 },
    });
  }

  async close() {
    const closers = [];
    if (this.worker) closers.push(this.worker.close());
    if (this.queue) closers.push(this.queue.close());
    await Promise.allSettled(closers);

    for (const connection of [this.workerConnection, this.queueConnection]) {
      if (!connection) continue;
      try {
        await connection.quit();
      } catch {
        connection.disconnect();
      }
    }

    this.worker = null;
    this.queue = null;
    this.workerConnection = null;
    this.queueConnection = null;
    this.startPromise = null;
  }
}

module.exports = { BullmqDriver };
