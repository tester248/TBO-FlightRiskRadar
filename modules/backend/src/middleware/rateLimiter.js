const rateLimit = require('express-rate-limit');
const AppError  = require('../utils/AppError');
const config    = require('../config');

/**
 * Factory: creates a rate limiter with the given window and max.
 * All limiters share the same error shape so the client can handle them uniformly.
 */
const createLimiter = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,   // `RateLimit-*` headers (RFC 6585)
    legacyHeaders:   false,  // Disable `X-RateLimit-*` headers
    handler: (req, res, next) => {
      next(new AppError(message, 429));
    },
  });

// ── Pre-configured limiters ──────────────────────────────

/** General API limiter — from config */
const apiLimiter = createLimiter(
  config.rateLimit.windowMs,
  config.rateLimit.max,
  'Too many requests from this IP. Please try again in 15 minutes.'
);

/** Auth limiter — stricter to prevent brute-force */
const authLimiter = createLimiter(
  15 * 60 * 1000,   // 15 minutes
  20,               // 20 attempts
  'Too many authentication attempts from this IP. Please try again in 15 minutes.'
);

/** Risk calculation limiter — moderately strict (computationally expensive) */
const riskLimiter = createLimiter(
  60 * 1000,   // 1 minute
  30,          // 30 calculations per minute
  'Risk calculation rate limit exceeded. Please wait a moment and try again.'
);

module.exports = { apiLimiter, authLimiter, riskLimiter };
