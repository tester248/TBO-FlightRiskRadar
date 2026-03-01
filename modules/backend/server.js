/**
 * server.js — Entry point.
 *
 * Responsibilities:
 *  1. Load environment variables
 *  2. Connect to MongoDB
 *  3. Start the HTTP server
 *  4. Handle uncaught / unhandled errors gracefully
 */
'use strict';

// Load env first — before any other import that might read process.env
require('dotenv').config();

const app       = require('./src/app');
const connectDB = require('./src/config/db');
const logger    = require('./src/utils/logger');

// Config is loaded after dotenv — it will throw if required vars are missing
const config = require('./src/config');

// ── Guard: required env variables ────────────────────────
// MongoDB optional for demo mode
const REQUIRED_ENV = ['JWT_SECRET', 'JWT_REFRESH_SECRET'];
const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length > 0) {
  logger.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

// ── Uncaught synchronous exceptions ──────────────────────
process.on('uncaughtException', (err) => {
  logger.error('UNCAUGHT EXCEPTION — shutting down…');
  logger.error(`${err.name}: ${err.message}`);
  process.exit(1);
});

// ── Start server ─────────────────────────────────────────
const PORT = config.port;

const startServer = async () => {
  // MongoDB optional for demo - comment out if not available
  if (process.env.MONGO_URI) {
    await connectDB();
  } else {
    logger.warn('⚠️  Running without MongoDB (demo mode)');
  }

  const server = app.listen(PORT, () => {
    logger.info(`FlightRiskRadar API running in ${config.nodeEnv} mode on port ${PORT}`);
    logger.info(`Health check: http://localhost:${PORT}/api/health`);
  });

  // ── Unhandled promise rejections ─────────────────────
  process.on('unhandledRejection', (err) => {
    logger.error('UNHANDLED REJECTION — shutting down gracefully…');
    logger.error(`${err.name}: ${err.message}`);
    server.close(() => {
      process.exit(1);
    });
  });

  // ── Graceful shutdown on SIGTERM (Docker / K8s) ──────
  process.on('SIGTERM', () => {
    logger.info('SIGTERM received — closing HTTP server gracefully…');
    server.close(() => {
      logger.info('Process terminated.');
      process.exit(0);
    });
  });

  // ── Graceful shutdown on SIGINT (Ctrl+C) ─────────────
  process.on('SIGINT', () => {
    logger.info('SIGINT received — closing HTTP server gracefully…');
    server.close(() => {
      logger.info('Process terminated.');
      process.exit(0);
    });
  });
};

startServer();
