/**
 * Lightweight load/soak probe (Phase 6) - no extra dependency.
 *
 * Usage:
 *   npm run dev          # terminal 1
 *   npm run load         # terminal 2
 *
 * It registers a throwaway user, creates one meeting, then hammers the read
 * paths (list, search, single meeting) with a configurable concurrency and
 * reports latency percentiles plus error counts. Tune with:
 *   BASE_URL, LOAD_REQUESTS (default 400), LOAD_CONCURRENCY (default 20)
 */
const BASE = process.env.BASE_URL || 'http://localhost:5000';
const REQUESTS = Number.parseInt(process.env.LOAD_REQUESTS, 10) || 400;
const CONCURRENCY = Number.parseInt(process.env.LOAD_CONCURRENCY, 10) || 20;

async function json(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(payload)}`);
  return payload.data;
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[index];
}

async function main() {
  const stamp = Date.now();
  const auth = await json('/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: 'Load Probe',
      email: `load${stamp}@meetly.test`,
      password: 'supersecret1',
    },
  });
  const meeting = await json('/api/v1/meetings', {
    method: 'POST',
    token: auth.token,
    body: { title: `Load test ${stamp}`, summary: 'roadmap performance probe' },
  });

  const targets = [
    '/api/v1/meetings?page=1&limit=10',
    `/api/v1/meetings/${meeting.id}`,
    '/api/v1/meetings/search?q=roadmap',
  ];

  const latencies = [];
  let errors = 0;
  let cursor = 0;

  async function worker() {
    for (;;) {
      const index = cursor++;
      if (index >= REQUESTS) return;
      const target = targets[index % targets.length];
      const started = process.hrtime.bigint();
      try {
        await json(target, { token: auth.token });
      } catch (err) {
        errors += 1;
        if (errors <= 5) console.error(`  [error] ${err.message}`);
      } finally {
        latencies.push(Number(process.hrtime.bigint() - started) / 1e6);
      }
    }
  }

  const startedAt = Date.now();
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  const elapsed = Date.now() - startedAt;

  const sorted = latencies.sort((a, b) => a - b);
  console.log(`\nRequests : ${REQUESTS} (concurrency ${CONCURRENCY})`);
  console.log(`Elapsed  : ${elapsed}ms  (~${Math.round((REQUESTS / elapsed) * 1000)} req/s)`);
  console.log(`Errors   : ${errors}`);
  console.log(`p50      : ${percentile(sorted, 50).toFixed(1)}ms`);
  console.log(`p95      : ${percentile(sorted, 95).toFixed(1)}ms`);
  console.log(`p99      : ${percentile(sorted, 99).toFixed(1)}ms`);
  console.log(`max      : ${sorted[sorted.length - 1].toFixed(1)}ms`);

  if (errors > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
