const winston = require('winston');

const { combine, timestamp, printf, colorize, json, errors } = winston.format;

// ── Custom readable format for development ─────────────────
const devFormat = combine(
  colorize({ all: true }),
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  errors({ stack: true }),
  printf(({ level, message, timestamp, stack }) => {
    return stack
      ? `[${timestamp}] ${level}: ${message}\n${stack}`
      : `[${timestamp}] ${level}: ${message}`;
  })
);

// ── Structured JSON format for production ──────────────────
const prodFormat = combine(
  timestamp(),
  errors({ stack: true }),
  json()
);

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: process.env.NODE_ENV === 'production' ? prodFormat : devFormat,
  transports: [
    new winston.transports.Console(),
    // Uncomment to persist logs to disk in production:
    // new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    // new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
  // Do not exit on handled exceptions
  exitOnError: false,
});

// Redirect console.* to Winston so third-party libs are captured
if (process.env.NODE_ENV !== 'test') {
  console.log   = (...args) => logger.info(args.join(' '));
  console.warn  = (...args) => logger.warn(args.join(' '));
  console.error = (...args) => logger.error(args.join(' '));
}

module.exports = logger;
