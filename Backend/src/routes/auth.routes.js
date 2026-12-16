/**
 * Auth routes.
 *
 * All three endpoints are behind `authLimiter` (brute-force protection) -
 * mounted in routes/index.js so the limit is visible at a glance.
 */
const router = require('express').Router();
const authController = require('../controllers/authController');
const validate = require('../middlewares/validate');
const { protect } = require('../middlewares/auth');
const { registerRules, loginRules } = require('../validators/auth.validators');

router.post('/register', registerRules, validate, authController.register);
router.post('/login', loginRules, validate, authController.login);
router.get('/me', protect, authController.me);

module.exports = router;
