/**
 * config/index.js — Unified, environment-aware configuration.
 *
 * Usage anywhere in the codebase:
 *   const config = require('../config');
 *   config.jwt.secret
 *   config.db.uri
 */
'use strict';

require('dotenv').config();

const env = process.env.NODE_ENV || 'development';

let envConfig;
try {
  envConfig = require(`./env/${env}`);
} catch {
  // Graceful fallback if an unexpected NODE_ENV is set
  envConfig = require('./env/development');
}

// ── Risk Scoring Weights (must sum to 1.0) ────────────────
const RISK_WEIGHTS = {
  historical: 0.40,
  weather:    0.30,
  route:      0.20,
  airline:    0.10,
};

// ── Risk Level Thresholds ─────────────────────────────────
const RISK_LEVELS = {
  LOW:    { min: 0,  max: 29,  label: 'Low' },
  MEDIUM: { min: 30, max: 69,  label: 'Medium' },
  HIGH:   { min: 70, max: 100, label: 'High' },
};

// ── Pagination Defaults ───────────────────────────────────
const PAGINATION = {
  defaultPage:  1,
  defaultLimit: 20,
  maxLimit:     100,
};

// ── Roles ─────────────────────────────────────────────────
const ROLES = {
  ADMIN:    'admin',
  ANALYST:  'analyst',
  USER:     'user',
};

/**
 * Merged, frozen config object.
 * Object.freeze prevents accidental mutation of shared config at runtime.
 */
const config = Object.freeze({
  ...envConfig,
  riskWeights: RISK_WEIGHTS,
  riskLevels:  RISK_LEVELS,
  pagination:  PAGINATION,
  roles:       ROLES,
});

module.exports = config;
