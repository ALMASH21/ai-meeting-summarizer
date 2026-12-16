/**
 * Phase 1 test suite: authentication.
 *
 * Covers: register (success / duplicate / validation), login (success /
 * wrong password / unknown email / generic error shape), token guard on
 * /auth/me, and the health probe.
 */
const request = require('supertest');
const {
  app,
  connect,
  reset,
  disconnect,
  register,
} = require('./helpers');

beforeAll(connect);
beforeEach(reset);
afterAll(disconnect);

describe('GET /api/v1/health', () => {
  test('responds with ok', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });
});

describe('POST /api/v1/auth/register', () => {
  test('creates an account, returns a token and never leaks the password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Alex Morgan', email: 'Alex@Meetly.test', password: 'supersecret1' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('alex@meetly.test'); // canonicalised
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  test('the returned token authenticates GET /auth/me', async () => {
    const { token, email } = await register();
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(email);
    expect(res.body.data.user.password).toBeUndefined();
  });

  test('rejects a duplicate email with 409', async () => {
    await register({ email: 'dup@meetly.test' });
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Other', email: 'dup@meetly.test', password: 'anotherpass1' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('conflict');
  });

  test('rejects invalid payloads with field-level validation errors', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: '', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['body.name', 'body.email', 'body.password']));
  });
});

describe('POST /api/v1/auth/login', () => {
  test('accepts valid credentials and returns a fresh token', async () => {
    const { email, password } = await register({ password: 'supersecret1' });
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.email).toBe(email);
  });

  test('wrong password -> 401 with a generic message', async () => {
    const { email } = await register();
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'definitely-wrong-1' });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  test('unknown email -> the SAME 401 message (no account enumeration)', async () => {
    await register();
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@meetly.test', password: 'whatever123' });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });
});

describe('GET /api/v1/auth/me (token guard)', () => {
  test('missing token -> 401', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('unauthorized');
  });

  test('garbage token -> 401', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not.a.jwt');
    expect(res.status).toBe(401);
  });

  test('token signed with a different secret -> 401', async () => {
    const jwt = require('jsonwebtoken');
    const forged = jwt.sign({ sub: '64b000000000000000000000' }, 'attacker-secret');
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });
});
