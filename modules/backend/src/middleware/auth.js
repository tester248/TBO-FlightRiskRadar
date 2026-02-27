const jwt            = require('jsonwebtoken');
const userRepository = require('../repositories/userRepository');
const AppError       = require('../utils/AppError');
const catchAsync     = require('../utils/catchAsync');
const config         = require('../config');

/**
 * protect — Verifies the Bearer JWT on every protected route.
 * Attaches the authenticated user to req.user.
 */
const protect = catchAsync(async (req, res, next) => {
  // 1. Extract token from Authorization header
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return next(new AppError('You are not logged in. Please log in to access this resource.', 401));
  }

  // 2. Verify token signature and expiry
  let decoded;
  try {
    decoded = jwt.verify(token, config.jwt.secret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Your session has expired. Please log in again.', 401));
    }
    return next(new AppError('Invalid token. Please log in again.', 401));
  }

  // 3. Check user still exists
  const currentUser = await userRepository.findByIdWithSecurity(decoded.id);
  if (!currentUser) {
    return next(new AppError('The account belonging to this token no longer exists.', 401));
  }

  // 4. Check if user is still active
  if (!currentUser.isActive) {
    return next(new AppError('Your account has been deactivated. Please contact support.', 401));
  }

  // 5. Check if password was changed after token was issued
  if (currentUser.changedPasswordAfter(decoded.iat)) {
    return next(new AppError('Password was recently changed. Please log in again.', 401));
  }

  // 6. Grant access
  req.user = currentUser;
  next();
});

/**
 * restrictTo — Role-based access control factory.
 * Usage: restrictTo('admin')  or  restrictTo('admin', 'moderator')
 */
const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError('You do not have permission to perform this action.', 403)
      );
    }
    next();
  };
};

module.exports = { protect, restrictTo };
