const express      = require('express');
const cors         = require('cors');
const helmet       = require('helmet');
const morgan       = require('morgan');
const mongoSanitize = require('express-mongo-sanitize');

const routes       = require('./routes');
const errorHandler = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimiter');
const AppError     = require('./utils/AppError');
const logger       = require('./utils/logger');
const config       = require('./config');

const app = express();

// ── Security headers ─────────────────────────────────────
app.use(helmet());

// ── CORS ─────────────────────────────────────────────────
app.use(
  cors({
    origin:      config.cors.origin,
    credentials: true,
    methods:     ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// ── HTTP request logging ─────────────────────────────────
if (config.nodeEnv === 'development') {
  app.use(morgan('dev'));
} else {
  // Structured access log for production log aggregators (e.g. Cloud Logging)
  app.use(
    morgan('combined', {
      stream: { write: (message) => logger.info(message.trim()) },
    })
  );
}

// ── Body parsers ─────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));        // Prevent oversized payloads
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// ── Data sanitisation ────────────────────────────────────
// Strips MongoDB operators ($, .) from user input to prevent NoSQL injection
app.use(mongoSanitize());

// ── Global API rate limiter ──────────────────────────────
app.use('/api', apiLimiter);

// ── Routes ───────────────────────────────────────────────
// Root route
app.get('/', (req, res) => {
  res.json({
    status: 'success',
    message: 'FlightRiskRadar API',
    version: '1.0.0',
    endpoints: {
      health: '/api/health',
      search: 'POST /api/search',
    },
  });
});

app.use('/api', routes);

// ── 404 handler ──────────────────────────────────────────
app.all('*', (req, res, next) => {
  next(new AppError(`Route ${req.method} ${req.originalUrl} not found.`, 404));
});

// ── Global error handler (must be last) ─────────────────
app.use(errorHandler);

module.exports = app;
