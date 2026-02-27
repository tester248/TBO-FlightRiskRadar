const AppError = require('../utils/AppError');
const logger   = require('../utils/logger');

// ── Specific error transformers ───────────────────────────

/** Mongoose CastError (bad ObjectId) */
const handleCastErrorDB = (err) =>
  new AppError(`Invalid ${err.path}: ${err.value}.`, 400);

/** Mongoose duplicate key error */
const handleDuplicateFieldsDB = (err) => {
  const field = Object.keys(err.keyValue)[0];
  const value = err.keyValue[field];
  return new AppError(
    `Duplicate value "${value}" for field "${field}". Please use a different value.`,
    400
  );
};

/** Mongoose ValidationError */
const handleValidationErrorDB = (err) => {
  const errors = Object.values(err.errors).map((el) => el.message);
  return new AppError(`Validation failed: ${errors.join('. ')}`, 400);
};

/** JWT invalid signature */
const handleJWTError = () =>
  new AppError('Invalid token. Please log in again.', 401);

/** JWT expired */
const handleJWTExpiredError = () =>
  new AppError('Your token has expired. Please log in again.', 401);

// ── Response helpers ──────────────────────────────────────

const sendErrorDev = (err, res) => {
  res.status(err.statusCode).json({
    status:     err.status,
    message:    err.message,
    error:      err,
    stack:      err.stack,
  });
};

const sendErrorProd = (err, res) => {
  // Operational: safe to send details
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      status:  err.status,
      message: err.message,
    });
  }

  // Programming / unknown error: do not leak details
  logger.error('UNHANDLED ERROR', err);
  return res.status(500).json({
    status:  'error',
    message: 'Something went wrong. Please try again later.',
  });
};

// ── Global Error Handler ──────────────────────────────────

/**
 * Express's 4-argument middleware acts as the global error handler.
 * Must be registered LAST in app.js.
 */
const errorHandler = (err, req, res, next) => {  // eslint-disable-line no-unused-vars
  err.statusCode = err.statusCode || 500;
  err.status     = err.status     || 'error';

  if (process.env.NODE_ENV === 'development') {
    logger.error(`${err.statusCode} — ${err.message}`);
    return sendErrorDev(err, res);
  }

  // production — transform known Mongoose / JWT errors into AppErrors
  let error = Object.create(err);

  if (error.name === 'CastError')       error = handleCastErrorDB(error);
  if (error.code === 11000)             error = handleDuplicateFieldsDB(error);
  if (error.name === 'ValidationError') error = handleValidationErrorDB(error);
  if (error.name === 'JsonWebTokenError')  error = handleJWTError();
  if (error.name === 'TokenExpiredError')  error = handleJWTExpiredError();

  sendErrorProd(error, res);
};

module.exports = errorHandler;
