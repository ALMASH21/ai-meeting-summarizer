const config = require('../../config/env');

/**
 * True when the job is on its last allowed attempt.
 * Works for both drivers: `attemptsMade` is 0 on the first run and increments
 * on every retry, matching BullMQ's convention.
 */
function isFinalAttempt(job) {
  const attempts = Math.max(1, job?.opts?.attempts || config.queue.attempts);
  const made = Number(job?.attemptsMade) || 0;
  return made + 1 >= attempts;
}

module.exports = { isFinalAttempt };
