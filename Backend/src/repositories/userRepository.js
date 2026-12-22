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
  return User.findOne({ email: email.toLowerCase() }).select('+password +googleId');
}

async function findByGoogleId(googleId) {
  return User.findOne({ googleId }).select('+googleId');
}

async function findById(id) {
  return User.findById(id).select(PUBLIC_PROJECTION);
}

async function linkGoogleId(id, googleId) {
  return User.findOneAndUpdate(
    { _id: id, googleId: { $in: [null, googleId] } },
    { $set: { googleId } },
    { new: true, runValidators: true },
  ).select('+googleId');
}

async function updateAvatar(id, avatar) {
  return User.findByIdAndUpdate(id, { $set: { avatar } }, { new: true, runValidators: true });
}

async function setPasswordResetToken(id, tokenHash, expiresAt) {
  return User.updateOne(
    { _id: id },
    { $set: { passwordResetTokenHash: tokenHash, passwordResetExpires: expiresAt } },
  );
}

async function resetPassword(tokenHash, passwordHash, now = new Date()) {
  return User.findOneAndUpdate(
    {
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: { $gt: now },
      isActive: true,
    },
    {
      $set: { password: passwordHash },
      $unset: { passwordResetTokenHash: 1, passwordResetExpires: 1 },
    },
    { new: true, runValidators: true },
  ).select('+password');
}

async function create({ name, email, password, googleId, avatar, role }) {
  return User.create({ name, email, password, googleId, avatar, role });
}

/** Used by the unique-index conflict handler (mongo code 11000 -> 409). */
async function existsByEmail(email) {
  return Boolean(await User.exists({ email: email.toLowerCase() }));
}

module.exports = {
  findByEmail,
  findByGoogleId,
  linkGoogleId,
  updateAvatar,
  setPasswordResetToken,
  resetPassword,
  findById,
  create,
  existsByEmail,
};
