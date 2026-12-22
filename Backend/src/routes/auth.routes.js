/**
 * Auth routes.
 *
 * Public credential endpoints use `authLimiter` for brute-force protection.
 */
const router = require('express').Router();
const authController = require('../controllers/authController');
const validate = require('../middlewares/validate');
const { authLimiter, passwordResetRequestLimiter } = require('../middlewares/rateLimit');
const { protect } = require('../middlewares/auth');
const {
  registerRules,
  loginRules,
  googleRules,
  forgotPasswordRules,
  resetPasswordRules,
} = require('../validators/auth.validators');

router.post('/register', authLimiter, registerRules, validate, authController.register);
router.post('/login', authLimiter, loginRules, validate, authController.login);
router.post('/google', authLimiter, googleRules, validate, authController.google);
router.post(
  '/forgot-password',
  passwordResetRequestLimiter,
  forgotPasswordRules,
  validate,
  authController.forgotPassword,
);
router.post(
  '/reset-password',
  authLimiter,
  resetPasswordRules,
  validate,
  authController.resetPassword,
);
router.get('/me', protect, authController.me);
router.post('/logout', protect, (req, res) => {
  res.clearCookie('meetly_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
  });
  res.status(200).json({ success: true, data: { message: 'Signed out successfully.' } });
});

module.exports = router;
