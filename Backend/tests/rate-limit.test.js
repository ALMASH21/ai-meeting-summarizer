/**
 * Phase 6: auth rate limiting.
 *
 * This file overrides AUTH_RATE_LIMIT_MAX BEFORE requiring the app, because
 * config/env.js reads the environment once at require time. Keeping it
 * separate stops the low limit from interfering with other suites.
 */
process.env.AUTH_RATE_LIMIT_MAX = '2';
process.env.PASSWORD_RESET_RATE_LIMIT_MAX = '2';
process.env.SMTP_HOST = 'smtp.test';
process.env.SMTP_USER = 'test@meetly.test';
process.env.SMTP_PASS = 'test-password';

const request = require('supertest');
const { app, connect, reset, disconnect, register } = require('./helpers');

beforeAll(connect);
beforeEach(reset);
afterAll(disconnect);

test('the auth limiter returns 429 after the configured number of attempts', async () => {
  const attempt = () =>
    request(app)
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', '198.51.100.11')
      .send({ email: 'nobody@meetly.test', password: 'wrong' });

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

test('successful sign-ins do not consume the failed-attempt limit', async () => {
  const { email, password } = await register();
  const attempt = () =>
    request(app)
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', '198.51.100.10')
      .send({ email, password });

  const responses = [await attempt(), await attempt(), await attempt()];

  expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
});

test('password reset requests are limited per IP', async () => {
  const attempt = () =>
    request(app)
      .post('/api/v1/auth/forgot-password')
      .set('X-Forwarded-For', '198.51.100.12')
      .send({ email: 'unknown@meetly.test' });

  const first = await attempt();
  const second = await attempt();
  const third = await attempt();

  expect(first.status).toBe(202);
  expect(second.status).toBe(202);
  expect(third.status).toBe(429);
});
