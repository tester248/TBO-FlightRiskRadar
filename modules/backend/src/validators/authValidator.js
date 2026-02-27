const Joi    = require('joi');
const config = require('../config');

const roleValues = Object.values(config.roles).filter((r) => r !== 'admin');

// ── Individual field schemas ─────────────────────────────

const passwordSchema = Joi.string()
  .min(8)
  .max(72)  // bcrypt truncates at 72 bytes
  .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
  .messages({
    'string.min':     'Password must be at least 8 characters.',
    'string.max':     'Password cannot exceed 72 characters.',
    'string.pattern.base':
      'Password must contain at least one uppercase letter, one lowercase letter, and one number.',
  });

const emailSchema = Joi.string()
  .email({ tlds: { allow: false } })  // tlds: false skips TLD validation (better for testing)
  .lowercase()
  .trim()
  .messages({
    'string.email': 'Please provide a valid email address.',
  });

// ── Schemas ──────────────────────────────────────────────

/**
 * POST /api/auth/register
 */
const registerSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(2)
    .max(60)
    .required()
    .messages({
      'string.min':  'Name must be at least 2 characters.',
      'string.max':  'Name cannot exceed 60 characters.',
      'any.required': 'Name is required.',
    }),

  email: emailSchema.required().messages({
    'any.required': 'Email is required.',
  }),

  password: passwordSchema.required().messages({
    'any.required': 'Password is required.',
  }),

  role: Joi.string()
    .valid(...roleValues)
    .default('user')
    .messages({
      'any.only': `Role must be one of: ${roleValues.join(', ')}.`,
    }),
});

/**
 * POST /api/auth/login
 */
const loginSchema = Joi.object({
  email: emailSchema.required().messages({
    'any.required': 'Email is required.',
  }),

  password: Joi.string()
    .required()
    .messages({
      'any.required': 'Password is required.',
      'string.empty': 'Password cannot be empty.',
    }),
});

module.exports = { registerSchema, loginSchema };
