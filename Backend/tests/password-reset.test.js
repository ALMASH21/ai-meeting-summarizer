/**
 * Password reset tests mock SMTP delivery but exercise the HTTP and MongoDB flow.
 */
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.SMTP_HOST = 'smtp.test';
process.env.SMTP_USER = 'test@meetly.test';
process.env.SMTP_PASS = 'test-password';

jest.mock('../src/services/emailService', () => ({
  assertConfigured: jest.fn(),
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
}));

const request = require('supertest');
const emailService = require('../src/services/emailService');
const User = require('../src/models/User');
const { app, connect, reset, disconnect, register } = require('./helpers');

beforeAll(connect);
beforeEach(async () => {
  await reset();
  jest.clearAllMocks();
  emailService.sendPasswordResetEmail.mockResolvedValue(undefined);
});
afterAll(disconnect);

describe('POST /api/v1/auth/forgot-password', () => {
  test('returns a generic response and emails a one-time reset link for an account', async () => {
    const account = await register({ email: 'reset@meetly.test' });
    const response = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: account.email });

    expect(response.status).toBe(202);
    expect(response.body.data.message).toMatch(/If an account exists/);
    expect(JSON.stringify(response.body)).not.toMatch(/[a-f0-9]{64}/);
    expect(emailService.sendPasswordResetEmail).toHaveBeenCalledTimes(1);

    const resetUrl = new URL(emailService.sendPasswordResetEmail.mock.calls[0][0].resetUrl);
    const token = resetUrl.searchParams.get('token');
    expect(resetUrl.origin).toBe('http://localhost:5173');
    expect(token).toMatch(/^[a-f0-9]{64}$/);

    const storedUser = await User.findById(account.user.id).select(
      '+passwordResetTokenHash +passwordResetExpires',
    );
    expect(storedUser.passwordResetTokenHash).not.toBe(token);
    expect(storedUser.passwordResetExpires.getTime()).toBeGreaterThan(Date.now());

    const resetResponse = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'new-secure-password' });
    expect(resetResponse.status).toBe(200);

    const newPasswordLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: account.email, password: 'new-secure-password' });
    const oldPasswordLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: account.email, password: account.password });
    const reusedToken = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'another-secure-password' });

    expect(newPasswordLogin.status).toBe(200);
    expect(oldPasswordLogin.status).toBe(401);
    expect(reusedToken.status).toBe(400);
  });

  test('does not disclose whether an email address is registered', async () => {
    const response = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'unknown@meetly.test' });

    expect(response.status).toBe(202);
    expect(response.body.data.message).toMatch(/If an account exists/);
    expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  test('rejects expired reset tokens', async () => {
    const account = await register({ email: 'expired@meetly.test' });
    await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: account.email });
    const token = new URL(emailService.sendPasswordResetEmail.mock.calls[0][0].resetUrl)
      .searchParams.get('token');

    await User.updateOne(
      { _id: account.user.id },
      { $set: { passwordResetExpires: new Date(Date.now() - 1000) } },
    );
    const response = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'new-secure-password' });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/invalid or has expired/);
  });
});
