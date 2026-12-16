/**
 * Phase 6 test suite: security baseline.
 *
 * Verifies the protections that are easy to break while adding features:
 * helmet headers, CORS allowlist (fails closed with the JSON envelope),
 * request correlation ids, body-size cap, NoSQL-injection resistance and
 * authentication on monitoring endpoints.
 *
 * Rate limiting is tested in its own file because it needs a very low limit
 * and would interfere with the registration calls here.
 */
const request = require('supertest');
const { app, connect, reset, disconnect, authedUser } = require('./helpers');

beforeAll(connect);
beforeEach(reset);
afterAll(disconnect);

describe('security headers', () => {
  test('helmet headers are present and x-powered-by is removed', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['referrer-policy']).toBeTruthy();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('health reports dependencies without creating a worker', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.body.data.dependencies).toMatchObject({
      mongo: 'connected',
      queue: { driver: 'inline' },
      storage: 'local',
      stt: 'stub',
      ai: 'stub',
    });
  });
});

describe('request correlation id', () => {
  test('a safe incoming id is echoed, an unsafe one is replaced', async () => {
    const echoed = await request(app)
      .get('/api/v1/health')
      .set('x-request-id', 'trace-abc.123');
    expect(echoed.headers['x-request-id']).toBe('trace-abc.123');

    const replaced = await request(app)
      .get('/api/v1/health')
      .set('x-request-id', 'bad id with spaces');
    expect(replaced.headers['x-request-id']).not.toBe('bad id with spaces');
    expect(replaced.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('CORS allowlist', () => {
  test('an allowed origin is echoed', async () => {
    const res = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173');

    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  test('a foreign origin is rejected with the standard error envelope', async () => {
    const res = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://evil.example');

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('forbidden');
  });
});

describe('input hardening', () => {
  test('a body over the configured limit is a 413', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'x'.repeat(1_100_000), email: 'big@meetly.test', password: 'supersecret1' });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('payload_too_large');
  });

  test('NoSQL operator injection in login is rejected by validation', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $gt: '' }, password: 'anything' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
  });

  test('metrics require authentication', async () => {
    const anonymous = await request(app).get('/api/v1/metrics');
    expect(anonymous.status).toBe(401);

    const user = await authedUser();
    const res = await user.get('/api/v1/metrics');
    expect(res.status).toBe(200);
    expect(res.body.data.counters.http_requests_total).toBeGreaterThan(0);
  });
});
