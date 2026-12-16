/**
 * Phase 6: auth rate limiting.
 *
 * This file overrides AUTH_RATE_LIMIT_MAX BEFORE requiring the app, because
 * config/env.js reads the environment once at require time. Keeping it
 * separate stops the low limit from interfering with other suites.
 */
process.env.AUTH_RATE_LIMIT_MAX = '2';

const request = require('supertest');
const { app, connect, reset, disconnect } = require('./helpers');

beforeAll(connect);
beforeEach(reset);
afterAll(disconnect);

test('the auth limiter returns 429 after the configured number of attempts', async () => {
  const attempt = () =>
    request(app).post('/api/v1/auth/login').send({ email: 'nobody@meetly.test', password: 'wrong' });

  const first = await attempt();
  const second = await attempt();
  const third = await attempt();

  expect(first.status).toBe(401);
  expect(second.status).toBe(401);
  expect(third.status).toBe(429);
  expect(third.body).toMatchObject({
    success: false,
    error: { code: 'too_many_requests' },
  });
});
