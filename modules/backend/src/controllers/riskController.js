const riskService = require('../services/riskService');
const catchAsync  = require('../utils/catchAsync');

/**
 * RiskController — exposes risk calculation endpoints.
 * Zero business logic — all delegated to riskService.
 */

/**
 * POST /api/risk/calculate
 *
 * Body can be either:
 *   A) { flightId }  — calculate for a stored flight doc (persisted)
 *   B) Raw payload   — ephemeral what-if calculation (not persisted)
 */
const calculateRisk = catchAsync(async (req, res) => {
  const { flightId, ...payload } = req.body;

  const result = flightId
    ? await riskService.calculateForFlight(flightId)
    : await riskService.calculateFromPayload(payload);

  res.status(200).json({
    status: 'success',
    data:   { riskAnalysis: result },
  });
});

/**
 * GET /api/risk/flight/:flightId
 * Retrieve the most recently calculated risk score for a stored flight.
 */
const getRiskByFlight = catchAsync(async (req, res) => {
  const result = await riskService.getRiskByFlightId(req.params.flightId);

  res.status(200).json({
    status: 'success',
    data:   { riskAnalysis: result },
  });
});

/**
 * GET /api/risk/high-risk
 * Returns all flights with risk score >= threshold (default 70).
 * Accessible to analyst and admin roles only.
 */
const getHighRiskFlights = catchAsync(async (req, res) => {
  const threshold = Number(req.query.threshold) || 70;
  const results   = await riskService.getHighRiskFlights(threshold);

  res.status(200).json({
    status: 'success',
    results: results.length,
    data:    { highRiskFlights: results },
  });
});

module.exports = { calculateRisk, getRiskByFlight, getHighRiskFlights };
