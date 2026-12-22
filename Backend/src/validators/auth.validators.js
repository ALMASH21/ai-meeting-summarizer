/**
 * Auth request validation chains (express-validator).
 * Chains only COLLECT errors - `validate` middleware turns them into a 400.
 */
const { body } = require('express-validator');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const registerRules = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ max: 100 }).withMessage('Name cannot exceed 100 characters'),
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .matches(EMAIL_RE).withMessage('Enter a valid email address')
    .toLowerCase(), // canonical form: Foo@Bar.com === foo@bar.com
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters'),
];

const loginRules = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .matches(EMAIL_RE).withMessage('Enter a valid email address')
    .toLowerCase(),
  body('password')
    .notEmpty().withMessage('Password is required'),
];

const googleRules = [
  body('credential')
    .isString().withMessage('Google credential is required')
    .notEmpty().withMessage('Google credential is required')
    .isLength({ max: 10000 }).withMessage('Google credential is too long'),
];

const forgotPasswordRules = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .matches(EMAIL_RE).withMessage('Enter a valid email address')
    .toLowerCase(),
];

const resetPasswordRules = [
  body('token')
    .isString().withMessage('Reset token is required')
    .matches(/^[a-f0-9]{64}$/i).withMessage('Reset token is invalid'),
  body('password')
    .isString().withMessage('Password is required')
    .isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters'),
];

module.exports = {
  registerRules,
  loginRules,
  googleRules,
  forgotPasswordRules,
  resetPasswordRules,
};
