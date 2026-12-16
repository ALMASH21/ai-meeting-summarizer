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
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const userRepository = require('../repositories/userRepository');
const { ConflictError, UnauthorizedError, InternalError } = require('../utils/errors');

const SALT_ROUNDS = 12;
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
  const hash = user ? user.password : DUMMY_HASH;
  const matches = await bcrypt.compare(password, hash);

  if (!user || !matches || !user.isActive) {
    throw new UnauthorizedError('Invalid email or password');
  }

  return authResponse(user, signToken(user));
}

/** Guard for `GET /auth/me` - the middleware already loaded the user. */
async function me(user) {
  const fresh = await userRepository.findById(user.id);
  if (!fresh) throw new InternalError('Account not found');
  return { user: fresh.toPublic() };
}

module.exports = { register, login, me, hashPassword };
