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

module.exports = { registerRules, loginRules };
