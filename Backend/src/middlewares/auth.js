/**
 * Token verification core - SHARED by the HTTP `protect` middleware and the
 * Socket.IO handshake (socket/socketAuth.js), so both transports enforce
 * byte-for-byte identical rules.
 *
 * Flow:  token -> jwt.verify(secret) -> payload.sub -> load user
 *        -> reject if missing / deactivated -> return the user document
 *
 * Why load the user on every request instead of trusting the payload?
 * The token is stateless, but the account is not: deleting or disabling an
 * account must take effect immediately, not when the token expires. The extra
 * indexed _id lookup is cheap; correctness wins.
 */
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const userRepository = require('../repositories/userRepository');
const { UnauthorizedError } = require('../utils/errors');

/** @returns {Promise<import('mongoose').Document>} the authenticated user */
async function authenticateToken(token) {
  if (!token) throw new UnauthorizedError('Authentication required. Provide a Bearer token.');

  let payload;
  try {
    payload = jwt.verify(token, config.jwt.secret);
  } catch {
    // Expired / tampered / wrong secret - one generic message on purpose:
    // telling a client WHY a token failed aids attackers.
    throw new UnauthorizedError('Invalid or expired token');
  }

  const user = await userRepository.findById(payload.sub);
  if (!user) throw new UnauthorizedError('Account no longer exists');
  if (!user.isActive) throw new UnauthorizedError('Account is deactivated');

  return user;
}

async function protect(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const bearerToken = header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : null;
    const token = req.cookies?.meetly_token || bearerToken;
    if (!token) throw new UnauthorizedError('Authentication required.');
    req.user = await authenticateToken(token);
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { protect, authenticateToken };
