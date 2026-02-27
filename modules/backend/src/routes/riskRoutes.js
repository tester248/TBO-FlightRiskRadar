const { Router } = require('express');

const { calculateRisk, getRiskByFlight, getHighRiskFlights } = require('../controllers/riskController');
const { protect, restrictTo }    = require('../middleware/auth');
const validate                    = require('../middleware/validate');
const { auditLogger }             = require('../middleware/auditLogger');
const { riskLimiter }             = require('../middleware/rateLimiter');
const { calculateRiskSchema, flightIdParamSchema } = require('../validators/riskValidator');

const router = Router();

router.use(protect);

// @route  POST /api/risk/calculate
// @access Private
router.post(
  '/calculate',
  riskLimiter,
  validate(calculateRiskSchema),
  auditLogger('RISK_CALCULATE', 'RiskScore'),
  calculateRisk
);

// @route  GET /api/risk/flight/:flightId
// @access Private
router.get(
  '/flight/:flightId',
  validate(flightIdParamSchema, 'params'),
  auditLogger('RISK_READ', 'RiskScore'),
  getRiskByFlight
);

// @route  GET /api/risk/high-risk
// @access Private — analyst and admin only
router.get(
  '/high-risk',
  restrictTo('analyst', 'admin'),
  getHighRiskFlights
);

module.exports = router;
