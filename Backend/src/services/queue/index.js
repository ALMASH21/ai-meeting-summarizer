/**
 * Queue factory + public API.
 *
 * Producers call `enqueue()`; the driver is chosen from config once and the
 * processors are registered lazily on first use (so tests that only import
 * the app do not start a worker).
 *
 *   QUEUE_DRIVER=inline  (dev/test)  -> services/queue/inlineDriver.js
 *   QUEUE_DRIVER=bullmq  (prod)      -> services/queue/bullmqDriver.js
 */
const config = require('../../config/env');
const { InlineDriver } = require('./inlineDriver');
const { BullmqDriver } = require('./bullmqDriver');

let driver = null;
let processorsRegistered = false;

function createDriver() {
  if (config.queue.driver === 'bullmq') return new BullmqDriver(config.queue);
  return new InlineDriver(config.queue);
}

function getDriver() {
  if (!driver) {
    driver = createDriver();
    registerProcessors(driver);
  }
  return driver;
}

function registerProcessors(target) {
  if (processorsRegistered) return;
  processorsRegistered = true;
  // Lazy require: processors depend on services that in turn use the queue,
  // and this avoids a load-time cycle.
  // eslint-disable-next-line global-require
  require('./processors').register(target);
}

async function enqueue(name, data, opts = {}) {
  return getDriver().add(name, data, opts);
}

/** Start the consumer (BullMQ worker). Inline is always ready. */
async function startQueue() {
  const target = getDriver();
  await target.start();
  return target;
}

async function stopQueue() {
  if (!driver) return;
  await driver.close();
  driver = null;
  processorsRegistered = false;
}

/** Wait until every inline job has settled (no-op for BullMQ). */
function whenQueueIdle() {
  return driver?.whenIdle?.() || Promise.resolve();
}

/** Test hook: clear in-memory job ids between suites. */
function resetQueue() {
  driver?.reset?.();
}

function queueStatus() {
  return {
    driver: config.queue.driver,
    name: config.queue.name,
    running: Boolean(driver),
  };
}

module.exports = {
  enqueue,
  startQueue,
  stopQueue,
  whenQueueIdle,
  resetQueue,
  queueStatus,
  getDriver,
};
