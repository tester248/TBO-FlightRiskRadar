const userRepository = require('../repositories/userRepository');
const AppError       = require('../utils/AppError');

/**
 * AuthService — Authentication and session business logic.
 *
 * Clean Architecture rule: this service has NO knowledge of HTTP,
 * Express, req/res, or Mongoose. It only works with plain data objects
 * and delegates all persistence to the UserRepository.
 */
class AuthService {
  /**
   * Register a new user.
   * @param {{ name: string, email: string, password: string, role?: string }} data
   * @returns {{ user: object, accessToken: string, refreshToken: string }}
   */
  async register(data) {
    const { name, email, password, role } = data;

    // Guard: duplicate email
    const alreadyExists = await userRepository.emailExists(email);
    if (alreadyExists) {
      throw new AppError('An account with this email already exists.', 409);
    }

    // Only allow 'user' and 'analyst' roles on self-registration.
    // 'admin' can only be assigned by another admin via a separate admin API.
    const safeRole = ['user', 'analyst'].includes(role) ? role : 'user';

    const user = await userRepository.create({ name, email, password, role: safeRole });

    return this._buildTokenResponse(user);
  }

  /**
   * Authenticate a user with email + password.
   * @param {{ email: string, password: string }} credentials
   * @returns {{ user: object, accessToken: string, refreshToken: string }}
   */
  async login({ email, password }) {
    // Include password hash for comparison
    const user = await userRepository.findByEmail(email, /* selectPassword */ true);

    // Deliberately vague error — prevents user enumeration
    if (!user || !(await user.comparePassword(password))) {
      throw new AppError('Invalid email or password.', 401);
    }

    if (!user.isActive) {
      throw new AppError('Your account has been deactivated. Please contact support.', 401);
    }

    // Non-blocking last-login stamp
    userRepository.stampLastLogin(user._id);

    return this._buildTokenResponse(user);
  }

  /**
   * Build standardised token + safe user response.
   * @private
   */
  _buildTokenResponse(user) {
    const accessToken  = user.signAccessToken();
    const refreshToken = user.signRefreshToken();

    return {
      user: {
        id:        user._id,
        name:      user.name,
        email:     user.email,
        role:      user.role,
        createdAt: user.createdAt,
      },
      accessToken,
      refreshToken,
    };
  }
}

module.exports = new AuthService();
