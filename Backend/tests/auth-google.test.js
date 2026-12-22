/**
 * Google auth tests use mocked Google token verification so they stay offline.
 */
process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';

jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({
    verifyIdToken: jest.fn(async ({ idToken }) => {
      if (idToken === 'invalid-google-token') throw new Error('Invalid token');
      return {
        getPayload: () => ({
          sub: 'google-user-123',
          email: 'google.user@meetly.test',
          email_verified: idToken !== 'unverified-google-token',
          name: 'Google User',
          picture: 'https://example.test/avatar.png',
        }),
      };
    }),
  })),
}));

const request = require('supertest');
const { app, connect, reset, disconnect, register } = require('./helpers');

beforeAll(connect);
beforeEach(reset);
afterAll(disconnect);

describe('POST /api/v1/auth/google', () => {
  test('creates a passwordless account from a verified Google credential', async () => {
    const response = await request(app)
      .post('/api/v1/auth/google')
      .send({ credential: 'valid-google-token' });

    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({
      email: 'google.user@meetly.test',
      name: 'Google User',
      avatar: 'https://example.test/avatar.png',
    });
    expect(response.body.data.user.password).toBeUndefined();
    expect(response.body.data.token).toEqual(expect.any(String));

    const passwordLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'google.user@meetly.test', password: 'not-a-password' });
    expect(passwordLogin.status).toBe(401);
  });

  test('rejects invalid credentials and unverified Google email addresses', async () => {
    const invalid = await request(app)
      .post('/api/v1/auth/google')
      .send({ credential: 'invalid-google-token' });
    const unverified = await request(app)
      .post('/api/v1/auth/google')
      .send({ credential: 'unverified-google-token' });

    expect(invalid.status).toBe(401);
    expect(unverified.status).toBe(401);
  });

  test('links a verified Google identity to an existing account with the same email', async () => {
    const existing = await register({ email: 'google.user@meetly.test' });
    const response = await request(app)
      .post('/api/v1/auth/google')
      .send({ credential: 'valid-google-token' });

    expect(response.status).toBe(200);
    expect(response.body.data.user.id).toBe(existing.user.id);
    expect(response.body.data.user.avatar).toBe('https://example.test/avatar.png');
  });
});
