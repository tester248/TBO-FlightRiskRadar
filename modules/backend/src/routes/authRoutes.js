const { Router } = require('express');

const { register, login, getMe }              = require('../controllers/authController');
const { protect }                              = require('../middleware/auth');
const validate                                 = require('../middleware/validate');
const { authLimiter }                          = require('../middleware/rateLimiter');
const { auditLogger }                          = require('../middleware/auditLogger');
const { registerSchema, loginSchema }          = require('../validators/authValidator');

const router = Router();

// ── Routes ────────────────────────────────────────────────

// @route  POST /api/auth/register
// @access Public
router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  auditLogger('AUTH_REGISTER', 'User'),
  register
);

// @route  POST /api/auth/login
// @access Public
router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  auditLogger('AUTH_LOGIN', 'User'),
  login
);

// @route  GET /api/auth/me
// @access Private
router.get('/me', protect, getMe);

module.exports = router;
