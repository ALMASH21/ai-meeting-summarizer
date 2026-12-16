/**
 * Tiny in-process metrics registry (Phase 6 monitoring).
 *
 * Deliberately dependency-free: counters are enough to answer "is the API
 * healthy and are jobs finishing?" without adding Prometheus to a student
 * project. The shape is stable, so swapping in `prom-client` later only
 * changes this file and the /metrics route.
 */
const startedAt = Date.now();
const counters = Object.create(null);

function inc(name, value = 1) {
  counters[name] = (counters[name] || 0) + value;
}

function snapshot() {
  return {
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    counters: { ...counters },
  };
}

/** Test hook. */
function reset() {
  for (const key of Object.keys(counters)) delete counters[key];
}

module.exports = { inc, snapshot, reset };
