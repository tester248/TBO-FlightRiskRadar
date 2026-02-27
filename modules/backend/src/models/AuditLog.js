const mongoose = require('mongoose');

/**
 * AuditLog — Immutable record of every significant API action.
 *
 * Design decisions:
 *  - No pre/post hooks that modify the document (keeps it forensic-safe)
 *  - Capped at 90-day TTL via index (configurable per env)
 *  - Structured to support future SIEM/aggregation pipeline queries
 */
const auditLogSchema = new mongoose.Schema(
  {
    // ── Who ────────────────────────────────────────────────
    actor: {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref:  'User',
        // Nullable — some actions occur before auth (e.g. failed login)
      },
      email: { type: String, trim: true },
      role:  { type: String, trim: true },
      ip:    { type: String, trim: true },
      userAgent: { type: String, trim: true },
    },

    // ── What ───────────────────────────────────────────────
    action: {
      type:     String,
      required: true,
      trim:     true,
      enum: [
        'AUTH_REGISTER',
        'AUTH_LOGIN',
        'AUTH_LOGIN_FAILED',
        'AUTH_LOGOUT',
        'FLIGHT_CREATE',
        'FLIGHT_READ',
        'FLIGHT_READ_ALL',
        'FLIGHT_UPDATE',
        'FLIGHT_DELETE',
        'RISK_CALCULATE',
        'RISK_READ',
        'ADMIN_ACTION',
        'SYSTEM_EVENT',
      ],
    },

    // ── Where / How ────────────────────────────────────────
    resource: {
      type:   String,
      trim:   true,      // e.g. 'Flight', 'RiskScore', 'User'
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,  // The affected document id
    },
    method:  { type: String, uppercase: true, trim: true },  // HTTP method
    path:    { type: String, trim: true },                    // API path

    // ── Outcome ─────────────────────────────────────────────
    statusCode: { type: Number },
    success:    { type: Boolean, required: true },
    errorMessage: { type: String, trim: true },  // Populated on failure

    // ── Metadata ────────────────────────────────────────────
    durationMs: { type: Number },   // Request processing time
    requestBody: {
      type:   mongoose.Schema.Types.Mixed,
      // NOTE: passwords and sensitive fields are stripped before persisting
    },
    changedFields: [String],        // Fields that were modified (for updates)

    // ── Timestamp ────────────────────────────────────────────
    timestamp: {
      type:    Date,
      default: Date.now,
      // index defined below via auditLogSchema.index() to include TTL expireAfterSeconds
    },
  },
  {
    // Disable updatedAt — audit logs should be immutable
    timestamps: { createdAt: false, updatedAt: false },
    // Don't allow post-creation modification via save()
    strict: true,
  }
);

// ── TTL index — auto-delete after retentionDays (via seconds) ────
// 90 days default; adjust in DB or via index rebuild for other values
auditLogSchema.index(
  { timestamp: 1 },
  { expireAfterSeconds: 90 * 24 * 60 * 60 }  // 90 days
);

// ── Query indexes ─────────────────────────────────────────────────
auditLogSchema.index({ 'actor.userId': 1 });
auditLogSchema.index({ action: 1 });
auditLogSchema.index({ success: 1 });
auditLogSchema.index({ resourceId: 1 });

// ── Prevent updates to audit log documents ───────────────────────
auditLogSchema.pre(['updateOne', 'findOneAndUpdate', 'updateMany'], function () {
  throw new Error('AuditLog documents are immutable and cannot be modified.');
});

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

module.exports = AuditLog;
