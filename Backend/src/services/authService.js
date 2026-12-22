/**
 * Auth service - all authentication business rules live here.
 *
 *   register: uniqueness pre-check -> bcrypt hash -> create -> sign token
 *   login:    find w/ password -> constant-shape compare -> sign token
 *
 * Both pre-check AND rely on the DB unique index: the pre-check gives a clean
 * 409 in the normal case, the index is what actually guarantees uniqueness
 * under concurrent registrations (and the error handler maps 11000 -> 409).
 *
 * One deliberate anti-enumeration detail: login answers "invalid credentials"
 * whether the email is unknown OR the password is wrong, and does the bcrypt
 * work anyway (see below) so response timing does not reveal which one failed.
 */
const bcrypt = require('bcryptjs');
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const config = require('../config/env');
const userRepository = require('../repositories/userRepository');
const emailService = require('./emailService');
const logger = require('../utils/logger');
const {
  ConflictError,
  UnauthorizedError,
  InternalError,
  ServiceUnavailableError,
  BadRequestError,
} = require('../utils/errors');

const SALT_ROUNDS = 12;
const googleClient = new OAuth2Client();
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
const PASSWORD_RESET_MESSAGE =
  'If an account exists for this email, we’ll send a reset link. If you don’t receive one, check your spam folder or confirm the email address.';
/** A real hash compared when the account does not exist - keeps timing flat. */
const DUMMY_HASH =
  '$2a$12$C6UzMDM.H6dfI/f/IKcEe.7l0lqNl4X1pPGl0ZXeXeKlL9rJ0v6W2';

async function hashPassword(plain) {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
}

function authResponse(user, token) {
  return { user: user.toPublic(), token };
}

/** @returns {Promise<{user, token}>} */
async function register({ name, email, password }) {
  if (await userRepository.existsByEmail(email)) {
    throw new ConflictError('An account with this email already exists');
  }

  const user = await userRepository.create({
    name,
    email,
    password: await hashPassword(password),
  });

  return authResponse(user, signToken(user));
}

/** @returns {Promise<{user, token}>} */
async function login({ email, password }) {
  const user = await userRepository.findByEmail(email);

  // Always run a compare, even for unknown emails, to equalise response time.
  const hash = user?.password || DUMMY_HASH;
  const matches = await bcrypt.compare(password, hash);

  if (!user || !user.password || !matches || !user.isActive) {
    throw new UnauthorizedError('Invalid email or password');
  }

  return authResponse(user, signToken(user));
}

async function loginWithGoogle(credential) {
  if (!config.google.clientId) {
    throw new ServiceUnavailableError('Google sign-in is not configured');
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: config.google.clientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new UnauthorizedError('Invalid Google credential');
  }

  if (!payload?.sub || !payload.email || payload.email_verified !== true) {
    throw new UnauthorizedError('Google account must have a verified email address');
  }

  const email = payload.email.toLowerCase();
  const googleAvatar =
    typeof payload.picture === 'string' && /^https:\/\//i.test(payload.picture)
      ? payload.picture
      : null;
  let user = await userRepository.findByGoogleId(payload.sub);

  if (!user) {
    user = await userRepository.findByEmail(email);
    if (user) {
      if (!user.isActive) throw new UnauthorizedError('Account is disabled');
      if (user.googleId && user.googleId !== payload.sub) {
        throw new ConflictError('This email is linked to a different Google account');
      }
      user = await userRepository.linkGoogleId(user.id, payload.sub);
      if (!user) {
        throw new ConflictError('This email is linked to a different Google account');
      }
    } else {
      user = await userRepository.create({
        name: (payload.name || email.split('@')[0]).slice(0, 100),
        email,
        googleId: payload.sub,
        avatar: googleAvatar,
      });
    }
  }

  if (!user.isActive) throw new UnauthorizedError('Account is disabled');
  if (googleAvatar && user.avatar !== googleAvatar) {
    user = await userRepository.updateAvatar(user.id, googleAvatar);
    if (!user) throw new UnauthorizedError('Account is no longer available');
  }
  return authResponse(user, signToken(user));
}

async function requestPasswordReset(email) {
  emailService.assertConfigured();
  const user = await userRepository.findByEmail(email);
  if (!user || !user.isActive) return { message: PASSWORD_RESET_MESSAGE };

  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
  await userRepository.setPasswordResetToken(user.id, tokenHash, expiresAt);

  const resetUrl = new URL('/reset-password', config.frontendUrl);
  resetUrl.searchParams.set('token', token);

  try {
    await emailService.sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl: resetUrl.toString(),
    });
  } catch (error) {
    logger.error('Password reset email delivery failed', {
      userId: user.id,
      message: error.message,
    });
  }

  return { message: PASSWORD_RESET_MESSAGE };
}

async function resetPassword({ token, password }) {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const passwordHash = await hashPassword(password);
  const user = await userRepository.resetPassword(tokenHash, passwordHash);
  if (!user) throw new BadRequestError('This password reset link is invalid or has expired');
  return { message: 'Your password has been reset. You can now sign in.' };
}

/** Guard for `GET /auth/me` - the middleware already loaded the user. */
async function me(user) {
  const fresh = await userRepository.findById(user.id);
  if (!fresh) throw new InternalError('Account not found');
  return { user: fresh.toPublic() };
}

module.exports = {
  register,
  login,
  loginWithGoogle,
  requestPasswordReset,
  resetPassword,
  me,
  hashPassword,
};
