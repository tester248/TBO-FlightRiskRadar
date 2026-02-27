const auditRepository = require('../repositories/auditRepository');
const config          = require('../config');

/**
 * auditLogger — Factory that creates an audit-logging middleware for a given action.
 *
 * Design:
 *  - Hooks into the response via res.on('finish') — runs AFTER the handler completes
 *  - Never blocks the request path
 *  - Strips sensitive fields (password, token, etc.) from logged payloads
 *  - Respects audit.enabled config flag
 *
 * Usage:
 *   router.post('/login',
 *     auditLogger('AUTH_LOGIN', 'User'),
 *     validate(loginSchema),
 *     authController.login
 *   );
 *
 * @param {string} action    Must be a valid AuditLog action enum value
 * @param {string} [resource]  Human-readable resource name (e.g. 'Flight', 'User')
 * @returns {Function}  Express middleware
 */
const auditLogger = (action, resource = '') => {
  return (req, res, next) => {
    if (!config.audit?.enabled) return next();

    const startedAt = Date.now();

    // Capture the response via the 'finish' event — fires after headers are sent
    res.on('finish', () => {
      const durationMs  = Date.now() - startedAt;
      const statusCode  = res.statusCode;
      const success     = statusCode >= 200 && statusCode < 400;

      // ── Build actor ────────────────────────────────────
      const actor = {
        userId:    req.user?._id    || req.user?.id || null,
        email:     req.user?.email  || null,
        role:      req.user?.role   || null,
        ip:        req.ip || req.headers['x-forwarded-for']?.split(',')[0]?.trim() || 'unknown',
        userAgent: req.headers['user-agent'] || 'unknown',
      };

      // ── Sanitise request body — strip all sensitive keys ──
      const SENSITIVE_KEYS = new Set([
        'password', 'passwordConfirm', 'currentPassword', 'newPassword',
        'token', 'accessToken', 'refreshToken', 'secret', 'apiKey', 'apiSecret',
        'authorization', 'credit_card', 'cvv', 'ssn',
      ]);

      const sanitiseBody = (body) => {
        if (!body || typeof body !== 'object') return body;
        const clean = {};
        for (const [key, value] of Object.entries(body)) {
          clean[key] = SENSITIVE_KEYS.has(key.toLowerCase()) ? '[REDACTED]' : value;
        }
        return clean;
      };

      // ── Determine resourceId from params or response body ──
      const resourceId =
        req.params?.id         ||
        req.params?.flightId   ||
        res.locals?.resourceId ||
        null;

      // ── Persist the entry  (fire-and-forget via repository) ──
      auditRepository.log({
        actor,
        action,
        resource,
        resourceId,
        method:      req.method,
        path:        req.originalUrl,
        statusCode,
        success,
        errorMessage: !success ? (res.locals?.errorMessage || undefined) : undefined,
        durationMs,
        requestBody: sanitiseBody(req.body),
        changedFields: res.locals?.changedFields || [],
        timestamp:    new Date(),
      });
    });

    next();
  };
};

/**
 * captureChangedFields — Middleware helper: stores which fields changed on a PATCH.
 * Controllers can set res.locals.changedFields = Object.keys(req.body) before responding.
 * This is wired into PATCH routes for detailed audit trails.
 */
const captureChangedFields = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    res.locals.changedFields = Object.keys(req.body);
  }
  next();
};

module.exports = { auditLogger, captureChangedFields };
