/**
 * Shared test helpers: DB lifecycle + authenticated request factories.
 *
 * Every test file does:
 *   beforeAll(connect); beforeEach(reset); afterAll(disconnect);
 * so suites never see each other's data.
 */
const request = require('supertest');
const mongoose = require('mongoose');
const { createApp } = require('../src/app');
const Meeting = require('../src/models/Meeting');
const { whenQueueIdle } = require('../src/services/queue');

const app = createApp();

async function connect() {
  await mongoose.connect(process.env.MONGO_URI);
  // Search uses a text index; make sure it exists before the first query so
  // tests never depend on autoIndex timing.
  await Meeting.init();
}

/**
 * Wipe every collection between tests.
 * Waits for background jobs first so a late summary cannot write into the
 * next test's empty database.
 */
async function reset() {
  await whenQueueIdle();
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

async function disconnect() {
  await mongoose.disconnect();
}

/** POST /auth/register -> { token, user } */
async function register(overrides = {}) {
  const payload = {
    name: 'Alex Morgan',
    email: `alex${Math.random().toString(36).slice(2, 8)}@meetly.test`,
    password: 'supersecret1',
    ...overrides,
  };
  const res = await request(app).post('/api/v1/auth/register').send(payload);
  if (res.status !== 201) {
    throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return { ...res.body.data, email: payload.email, password: payload.password };
}

/** Register a user and return an authenticated request agent factory. */
async function authedUser(overrides = {}) {
  const { token, user } = await register(overrides);
  return {
    token,
    user, // { id, email, ... } - lets tests assert ownership against real ids
    get: (url) => request(app).get(url).set('Authorization', `Bearer ${token}`),
    post: (url) => request(app).post(url).set('Authorization', `Bearer ${token}`),
    patch: (url) => request(app).patch(url).set('Authorization', `Bearer ${token}`),
    delete: (url) => request(app).delete(url).set('Authorization', `Bearer ${token}`),
  };
}

/** Minimal valid meeting payload for creation tests. */
function meetingPayload(overrides = {}) {
  return {
    title: 'Quarterly planning',
    duration: 2520, // 42 minutes, in SECONDS (project convention)
    date: '2026-01-15T10:00:00.000Z',
    participants: [{ name: 'Alex Morgan' }, { name: 'Sam Rivera' }],
    summary: 'Agreed on Q1 roadmap and staffing.',
    ...overrides,
  };
}

/**
 * Boots the Express app behind a real HTTP server with Socket.IO attached,
 * on an ephemeral port - exactly what a browser client would talk to.
 * @returns {Promise<{io: import('socket.io').Server, port: number, close: () => Promise<void>}>}
 */
async function startServer() {
  const http = require('http');
  const { createSocketServer } = require('../src/socket');

  const server = http.createServer(app);
  const io = createSocketServer(server);

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  return {
    io,
    port: server.address().port,
    async close() {
      // socket.io closes the engine (and usually the server with it); the
      // second call is guarded so double-close is harmless.
      await new Promise((resolve) => io.close(() => resolve()));
      if (server.listening) await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

/** Poll until `predicate()` is true (async events/jobs need a little slack). */
async function waitFor(predicate, timeout = 5000) {
  const started = Date.now();
  for (;;) {
    if (predicate()) return;
    if (Date.now() - started > timeout) throw new Error('waitFor timed out');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

module.exports = {
  app,
  connect,
  reset,
  disconnect,
  register,
  authedUser,
  meetingPayload,
  startServer,
  waitFor,
};
