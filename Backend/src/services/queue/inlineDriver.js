/**
 * In-process job driver (QUEUE_DRIVER=inline - default in dev/test).
 *
 * It implements the same tiny contract as the BullMQ driver:
 *   process(name, handler) / add(name, data, opts) / start() / close()
 *
 * Jobs run one at a time off the caller's stack (setImmediate), with the same
 * retry + exponential-backoff semantics as BullMQ, and deterministic job ids
 * for duplicate prevention. This is what lets the whole Phase 4 pipeline be
 * tested without Redis while production uses the real thing.
 */
const crypto = require('node:crypto');

class InlineDriver {
  constructor({ concurrency = 1, attempts = 3, backoffMs = 100 } = {}) {
    this.name = 'inline';
    this.concurrency = Math.max(1, concurrency);
    this.defaultAttempts = Math.max(1, attempts);
    this.defaultBackoffMs = Math.max(0, backoffMs);

    this.handlers = new Map();
    this.pending = [];
    this.seen = new Map(); // jobId -> { status, at, error? }
    this.running = 0;
    this.idleWaiters = [];
    this.closed = false;
  }

  process(name, handler) {
    if (typeof handler !== 'function') throw new Error(`No handler for job ${name}`);
    this.handlers.set(name, handler);
    return this;
  }

  async add(name, data, opts = {}) {
    const id = opts.jobId || `${name}-${crypto.randomUUID()}`;
    if (this.seen.has(id)) {
      return { id, queued: false, duplicate: true, status: this.seen.get(id).status };
    }

    this.seen.set(id, { status: 'queued', at: Date.now() });
    this.pending.push({
      id,
      name,
      data,
      opts: {
        attempts: Math.max(1, opts.attempts || this.defaultAttempts),
        backoffMs: Math.max(0, opts.backoffMs ?? this.defaultBackoffMs),
      },
      attemptsMade: 0,
    });

    this.#schedule();
    return { id, queued: true, duplicate: false };
  }

  async start() {
    this.closed = false;
    return this;
  }

  #schedule() {
    if (this.closed) return;
    // Keep up to `concurrency` jobs in flight, each on its own macrotask.
    while (this.running < this.concurrency && this.pending.length > 0) {
      const job = this.pending.shift();
      this.running += 1;
      setImmediate(() => this.#run(job));
    }
    if (this.running === 0 && this.pending.length === 0) this.#resolveIdle();
  }

  async #run(job) {
    const handler = this.handlers.get(job.name);
    if (!handler) {
      this.seen.set(job.id, { status: 'failed', error: `No handler for ${job.name}` });
      this.running -= 1;
      this.#schedule();
      return;
    }

    const attempts = job.opts.attempts;
    for (let attempt = 0; attempt < attempts; attempt++) {
      job.attemptsMade = attempt; // BullMQ convention: previous attempts count
      try {
        await handler(job);
        this.seen.set(job.id, { status: 'completed', at: Date.now() });
        this.running -= 1;
        this.#schedule();
        return;
      } catch (err) {
        const isFinal = attempt + 1 >= attempts;
        if (isFinal) {
          this.seen.set(job.id, {
            status: 'failed',
            at: Date.now(),
            error: err?.message || 'job failed',
          });
          this.running -= 1;
          this.#schedule();
          return;
        }
        await this.#delay(job.opts.backoffMs * 2 ** attempt);
      }
    }
  }

  #delay(ms) {
    if (ms <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, ms);
      // Never keep a test process alive just because a retry is pending.
      timer.unref?.();
    });
  }

  /** Resolves when every queued/running job has settled (tests/tools). */
  whenIdle() {
    if (this.running === 0 && this.pending.length === 0) return Promise.resolve();
    return new Promise((resolve) => this.idleWaiters.push(resolve));
  }

  #resolveIdle() {
    const waiters = this.idleWaiters;
    this.idleWaiters = [];
    for (const resolve of waiters) resolve();
  }

  /** Test hook: forget every job id (fresh idempotency state). */
  reset() {
    this.pending = [];
    this.seen.clear();
    this.running = 0;
    this.#resolveIdle();
  }

  async close() {
    this.closed = true;
    this.pending = [];
    this.running = 0;
    this.#resolveIdle();
  }
}

module.exports = { InlineDriver };
