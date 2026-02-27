const BaseRepository = require('./baseRepository');
const User           = require('../models/User');

/**
 * UserRepository — Domain-specific queries for the User collection.
 * All password-touching logic stays in the model's instance methods.
 */
class UserRepository extends BaseRepository {
  constructor() {
    super(User);
  }

  /**
   * Find a user by email (case-insensitive via lowercase: true in schema).
   * Does NOT include password by default — pass selectPassword: true when needed.
   * @param {string} email
   * @param {boolean} [selectPassword=false]
   */
  async findByEmail(email, selectPassword = false) {
    const select = selectPassword ? '+password +passwordChangedAt' : undefined;
    return this.findOne({ email }, { select });
  }

  /**
   * Find a user by id, including passwordChangedAt for JWT validation.
   * @param {string} id
   */
  async findByIdWithSecurity(id) {
    return this.findById(id, { select: '+passwordChangedAt' });
  }

  /**
   * Check whether an email is already registered (lightweight — no full doc).
   * @param {string} email
   * @returns {Promise<boolean>}
   */
  async emailExists(email) {
    const count = await this.count({ email });
    return count > 0;
  }

  /**
   * Update last login timestamp without triggering full validation.
   * @param {string} userId
   */
  async stampLastLogin(userId) {
    return this.Model.findByIdAndUpdate(
      userId,
      { lastLogin: new Date() },
      { new: false, runValidators: false }
    ).exec();
  }

  /**
   * Deactivate a user account (soft delete).
   * @param {string} userId
   */
  async deactivate(userId) {
    return this.updateById(userId, { isActive: false });
  }

  /**
   * List all users with pagination — admin view.
   * @param {{ page: number, limit: number }} pagination
   */
  async listPaginated({ page = 1, limit = 20 } = {}) {
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      this.findMany({}, {
        sort:   '-createdAt',
        skip,
        limit,
        select: '-__v',
        lean:   true,
      }),
      this.count(),
    ]);
    return { users, total };
  }
}

module.exports = new UserRepository();
