/**
 * User model.
 *
 * Security notes:
 *   - `password` is a bcrypt hash and is `select: false`, so it is NOT part
 *     of a normal query result. Only the auth service asks for it explicitly
 *     (`.select('+password')`) when verifying a login.
 *   - `email` is unique - the unique index lives in the database, which is the
 *     only place a uniqueness guarantee can be enforced atomically. A duplicate
 *     insert surfaces as mongo error code 11000 and is translated to 409 by
 *     the error handler.
 *   - `isActive` allows disabling an account without deleting history; the
 *     auth middleware rejects tokens whose user was deactivated.
 */
const { Schema, model } = require('mongoose');
const { schemaOptions } = require('./serialize');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true, // creates a unique index
      lowercase: true, // storage canonicalisation: Foo@X.com === foo@x.com
      trim: true,
      match: [EMAIL_RE, 'Invalid email address'],
    },
    password: {
      type: String,
      required: false,
      minlength: [8, 'Password must be at least 8 characters'],
      select: false, // never returned unless explicitly selected
    },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    avatar: { type: String, default: null },
    isActive: { type: Boolean, default: true },
  },
  schemaOptions
);

/** Shape returned to clients - guarantees `password` can never leak. */
userSchema.methods.toPublic = function toPublic() {
  return {
    id: this.id,
    name: this.name,
    email: this.email,
    role: this.role,
    avatar: this.avatar,
    isActive: this.isActive,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = model('User', userSchema);
