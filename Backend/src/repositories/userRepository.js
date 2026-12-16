/**
 * User repository - the ONLY file that talks to the `users` collection.
 * Controllers/services never build user queries themselves, so storage
 * decisions (index hints, projections, soft deletes) are changeable in one
 * place.
 */
const User = require('../models/User');

/** -password: the field is already `select: false`, this makes intent clear. */
const PUBLIC_PROJECTION = '-password';

async function findByEmail(email) {
  // Password must be selected here so the auth service can verify it.
  return User.findOne({ email: email.toLowerCase() }).select('+password');
}

async function findById(id) {
  return User.findById(id).select(PUBLIC_PROJECTION);
}

async function create({ name, email, password, role }) {
  return User.create({ name, email, password, role });
}

/** Used by the unique-index conflict handler (mongo code 11000 -> 409). */
async function existsByEmail(email) {
  return Boolean(await User.exists({ email: email.toLowerCase() }));
}

module.exports = { findByEmail, findById, create, existsByEmail };
