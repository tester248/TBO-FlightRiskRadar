const authService = require('../services/authService');
const catchAsync  = require('../utils/catchAsync');

/**
 * AuthController — Pure HTTP layer. Zero business logic.
 * All work is delegated to authService.
 */

/**
 * POST /api/auth/register
 * Creates a new user account and returns JWT tokens.
 */
const register = catchAsync(async (req, res) => {
  const result = await authService.register(req.body);

  res.status(201).json({
    status:  'success',
    message: 'Account created successfully.',
    data:    result,
  });
});

/**
 * POST /api/auth/login
 * Authenticates credentials and returns JWT tokens.
 */
const login = catchAsync(async (req, res) => {
  const result = await authService.login(req.body);

  res.status(200).json({
    status:  'success',
    message: 'Logged in successfully.',
    data:    result,
  });
});

/**
 * GET /api/auth/me
 * Returns the profile of the currently authenticated user.
 * req.user is attached by the protect middleware.
 */
const getMe = catchAsync(async (req, res) => {
  res.status(200).json({
    status: 'success',
    data:   { user: req.user },
  });
});

module.exports = { register, login, getMe };
