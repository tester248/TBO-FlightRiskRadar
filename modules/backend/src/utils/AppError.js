/**
 * AppError — Operational error class.
 *
 * Distinguishes between *operational* errors (safe to send to client)
 * and *programming* errors (unhandled bugs — should never reach the client).
 */
class AppError extends Error {
  /**
   * @param {string} message  Human-readable error message
   * @param {number} statusCode  HTTP status code
   */
  constructor(message, statusCode) {
    super(message);

    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;   // Flag for the global error handler

    // Preserve clean stack trace (excludes this constructor)
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
