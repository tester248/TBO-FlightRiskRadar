const tboAirService = require('../services/tboAirService');
const riskService = require('../services/riskService');
const openSkyService = require('../services/openSkyService');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

/**
 * SearchController - Main flight search with risk analysis
 * This is the core endpoint that combines TBO flight search with risk scoring
 */

/**
 * POST /api/search
 * Search flights and calculate risk scores
 * 
 * Body: {
 *   origin: "DXB",
 *   destination: "DEL", 
 *   date: "2026-03-15",
 *   adults: 1
 * }
 */
const searchFlights = catchAsync(async (req, res) => {
  const { origin, destination, date, adults = 1 } = req.body;

  // Validation
  if (!origin || !destination || !date) {
    throw new AppError('origin, destination, and date are required', 400);
  }

  // Validate IATA codes (3 letters)
  if (!/^[A-Z]{3}$/i.test(origin) || !/^[A-Z]{3}$/i.test(destination)) {
    throw new AppError('Invalid IATA airport codes', 400);
  }

  // Validate date format (YYYY-MM-DD)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new AppError('Invalid date format. Use YYYY-MM-DD', 400);
  }

  // Search flights via TBO
  const flights = await tboAirService.searchFlights({
    origin,
    destination,
    date,
    adults: parseInt(adults, 10)
  });

  if (flights.length === 0) {
    return res.status(200).json({
      status: 'success',
      results: 0,
      data: {
        flights: [],
        message: 'No flights found for this route and date'
      }
    });
  }

  // Get historical route statistics from OpenSky (runs in parallel with risk calculations)
  logger.info(`[SearchController] Fetching OpenSky historical data for ${origin} → ${destination}`);
  let routeStats;
  try {
    routeStats = await openSkyService.getRouteStatistics(origin, destination, 6);
    logger.info(`[SearchController] OpenSky data: ${routeStats.totalFlights} historical flights, delay rate: ${(routeStats.historicalDelayRate * 100).toFixed(1)}%`);
  } catch (err) {
    logger.warn(`[SearchController] OpenSky query failed: ${err.message}, using fallback data`);
    routeStats = {
      historicalDelayRate: 0.5,
      routeFrequencyScore: 0.5,
      dataAvailable: false
    };
  }

  // Calculate risk scores for each flight (asynchronously)
  const flightsWithRisk = await Promise.all(
    flights.map(async (flight) => {
      try {
        // Calculate risk score using our risk service with REAL OpenSky data
        const riskAnalysis = await riskService.calculateFromPayload({
          origin: { latitude: null, longitude: null }, // TODO: Add airport coords
          destination,
          originCode: origin,
          destinationCode: destination,
          historicalDelayRate: routeStats.historicalDelayRate,
          routeFrequencyScore: routeStats.reliabilityScore ? (routeStats.reliabilityScore / 100) : 0.5,
          airlinePerformanceScore: 0.70 // TODO: Add airline-specific data
        });

        return {
          ...flight,
          riskScore: riskAnalysis.overallScore,
          riskLevel: riskAnalysis.riskLevel,
          riskFactors: riskAnalysis.factors,
          riskSummary: riskAnalysis.summary,
          historicalData: {
            totalFlights: routeStats.totalFlights,
            dataSource: routeStats.dataAvailable ? 'OpenSky Network' : 'Estimated',
            dateRange: routeStats.dateRange
          }
        };
      } catch (err) {
        logger.error(`[SearchController] Risk calculation error: ${err.message}`);
        // If risk calculation fails, return flight without risk data
        return {
          ...flight,
          riskScore: null,
          riskLevel: 'unknown',
          riskSummary: 'Risk analysis unavailable'
        };
      }
    })
  );

  // Separate high-risk flights for hotel recovery
  const highRiskFlights = flightsWithRisk.filter(f => f.riskScore >= 70);
  const shouldShowHotels = highRiskFlights.length > 0;

  res.status(200).json({
    status: 'success',
    results: flightsWithRisk.length,
    highRiskCount: highRiskFlights.length,
    data: {
      searchParams: { origin, destination, date },
      flights: flightsWithRisk,
      hotelRecoveryAvailable: shouldShowHotels,
      message: shouldShowHotels 
        ? `${highRiskFlights.length} high-risk flights detected. Hotel recovery options available.`
        : 'All flights have acceptable risk levels.'
    }
  });
});

module.exports = { searchFlights };
