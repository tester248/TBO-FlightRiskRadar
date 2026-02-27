const BaseRepository = require('./baseRepository');
const AuditLog       = require('../models/AuditLog');

/**
 * AuditRepository — Write-append audit log access.
 *
 * Design: writes are fire-and-forget (non-blocking) to avoid slowing
 * the main request path. Reads are for admin dashboards only.
 */
class AuditRepository extends BaseRepository {
  constructor() {
    super(AuditLog);
  }

  /**
   * Persist an audit event. Errors are swallowed — audit failure must
   * never crash the main request pipeline.
   *
   * @param {object} entry  See AuditLog schema for structure
   */
  async log(entry) {
    try {
      // Fire-and-forget — do not await in the request path
      AuditLog.create(entry).catch((err) => {
        // Use process.stderr directly to avoid circular logger dependency
        process.stderr.write(`[AuditRepository] Failed to persist audit log: ${err.message}\n`);
      });
    } catch (err) {
      process.stderr.write(`[AuditRepository] Unexpected audit error: ${err.message}\n`);
    }
  }

  /**
   * Query audit logs for a specific user (admin view).
   * @param {string} userId
   * @param {{ page: number, limit: number }} pagination
   */
  async findByUser(userId, { page = 1, limit = 50 } = {}) {
    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      this.findMany(
        { 'actor.userId': userId },
        { sort: '-timestamp', skip, limit, lean: true }
      ),
      this.count({ 'actor.userId': userId }),
    ]);
    return { logs, total };
  }

  /**
   * Query audit logs by action type (e.g. 'AUTH_LOGIN_FAILED').
   * @param {string} action
   * @param {{ page: number, limit: number }} pagination
   */
  async findByAction(action, { page = 1, limit = 50 } = {}) {
    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      this.findMany(
        { action },
        { sort: '-timestamp', skip, limit, lean: true }
      ),
      this.count({ action }),
    ]);
    return { logs, total };
  }

  /**
   * Recent failed authentication attempts — useful for security monitoring.
   * @param {number} [limitCount=100]
   */
  async recentFailedLogins(limitCount = 100) {
    return this.findMany(
      { action: 'AUTH_LOGIN_FAILED', success: false },
      { sort: '-timestamp', limit: limitCount, lean: true }
    );
  }

  /**
   * Summary stats for admin dashboard.
   */
  async summary() {
    return this.aggregate([
      {
        $group: {
          _id:           '$action',
          total:         { $sum: 1 },
          successCount:  { $sum: { $cond: ['$success', 1, 0] } },
          failCount:     { $sum: { $cond: ['$success', 0, 1] } },
          lastOccurred:  { $max: '$timestamp' },
        },
      },
      { $sort: { total: -1 } },
    ]);
  }
}

module.exports = new AuditRepository();
