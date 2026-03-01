const { Router } = require('express');

const authRoutes   = require('./authRoutes');
const flightRoutes = require('./flightRoutes');
const flightSearchRoutes = require('./flightSearchRoutes');
const riskRoutes   = require('./riskRoutes');
const searchRoutes = require('./searchRoutes');

const router = Router();

// ── API health check ──────────────────────────────────────
router.get('/health', (req, res) => {
  res.status(200).json({
    status:    'success',
    message:   'FlightRiskRadar API is running.',
    timestamp: new Date().toISOString(),
    version:   process.env.npm_package_version || '1.0.0',
  });
});

// ── Mount sub-routers ─────────────────────────────────────
router.use('/search',  searchRoutes);  // Main flight search endpoint
router.use('/auth',    authRoutes);
router.use('/flights', flightSearchRoutes);  // Public flight search
router.use('/risk',    riskRoutes);

module.exports = router;
