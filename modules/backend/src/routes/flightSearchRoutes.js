const { Router } = require('express');
const tboAirClient = require('../services/tboAirClient');
const catchAsync = require('../utils/catchAsync');
const logger = require('../utils/logger');

const router = Router();

/**
 * POST /api/flights/search
 * Search flights with TBO Air API and calculate risk scores
 */
router.post('/search', catchAsync(async (req, res) => {
  const { origin, destination, date, passengers } = req.body;

  if (!origin || !destination || !date) {
    return res.status(400).json({
      status: 'error',
      message: 'Missing required fields: origin, destination, date'
    });
  }

  logger.info(`[Search] ${origin} → ${destination} on ${date}`);

  // Search flights via TBO
  let tboFlights = await tboAirClient.searchFlights({
    origin,
    destination,
    date,
    adults: passengers?.adults || 1,
    children: passengers?.children || 0,
    infants: passengers?.infants || 0
  });

  // If no TBO results, use demo data
  if (tboFlights.length === 0) {
    logger.warn('[Search] No TBO flights, using demo data');
    tboFlights = generateDemoFlights(origin, destination, date);
  }

  // Calculate risk scores for each flight
  const flightsWithRisk = tboFlights.map(flight => ({
    ...flight,
    ...calculateRiskScore(flight, origin, destination)
  }));

  // Sort by risk score (lowest first)
  flightsWithRisk.sort((a, b) => a.riskScore - b.riskScore);

  // Calculate summary
  const averageRisk = Math.round(
    flightsWithRisk.reduce((sum, f) => sum + f.riskScore, 0) / flightsWithRisk.length
  );

  // Generate hotel recovery if any high-risk flights
  const hasHighRisk = flightsWithRisk.some(f => f.riskScore >= 70);
  const hotelRecovery = hasHighRisk ? generateDemoHotels(destination) : null;

  res.status(200).json({
    status: 'success',
    data: {
      flights: flightsWithRisk.slice(0, 10), // Limit to 10 for demo
      summary: {
        total: flightsWithRisk.length,
        averageRisk,
        hasHighRisk
      },
      hotelRecovery
    }
  });
}));

/**
 * Calculate risk score for a flight (demo algorithm)
 */
function calculateRiskScore(flight, origin, destination) {
  // Base risk score (random for demo)
  let riskScore = Math.floor(Math.random() * 100);

  // Adjust based on airline (demo logic)
  const reliableAirlines = ['Emirates', 'Singapore Airlines', 'Qatar'];
  if (reliableAirlines.some(airline => flight.airline.includes(airline))) {
    riskScore = Math.max(0, riskScore - 20);
  }

  // Adjust based on stops
  riskScore += (flight.stops || 0) * 10;

  // Clamp to 0-100
  riskScore = Math.max(0, Math.min(100, riskScore));

  // Generate explanation
  const riskLevel = riskScore < 30 ? 'Low' : riskScore < 70 ? 'Medium' : 'High';
  const factors = [];
  
  if (flight.stops > 0) factors.push(`${flight.stops} stop(s)`);
  if (riskScore >= 70) factors.push('Historical delays common on this route');
  if (riskScore < 30) factors.push('Excellent on-time performance');
  
  const riskExplanation = `${riskLevel} risk. ${factors.join('. ')}.`;

  return {
    riskScore,
    riskLevel,
    riskExplanation
  };
}

/**
 * Generate demo flights when TBO is unavailable
 */
function generateDemoFlights(origin, destination, date) {
  const airlines = ['Emirates', 'SpiceJet', 'Air India', 'Indigo', 'Vistara'];
  const flights = [];

  for (let i = 0; i < 5; i++) {
    const departureHour = 6 + i * 3;
    const duration = 180 + Math.floor(Math.random() * 60);
    
    flights.push({
      airline: airlines[i % airlines.length],
      flightNumber: `${['EK', 'SG', 'AI', '6E', 'UK'][i % 5]}${Math.floor(Math.random() * 900) + 100}`,
      origin,
      destination,
      departureTime: `${date}T${String(departureHour).padStart(2, '0')}:00:00`,
      arrivalTime: `${date}T${String(departureHour + Math.floor(duration / 60)).padStart(2, '0')}:${String(duration % 60).padStart(2, '0')}:00`,
      duration: `${Math.floor(duration / 60)}h ${duration % 60}m`,
      price: `USD ${Math.floor(Math.random() * 400) + 200}`,
      cabinClass: 'Economy',
      stops: i % 2,
      isRefundable: i % 3 === 0
    });
  }

  return flights;
}

/**
 * Generate demo hotels for recovery
 */
function generateDemoHotels(destination) {
  return [
    {
      name: `${destination} Airport Hotel`,
      distance: '2km from terminal',
      price: 'USD 120/night',
      rating: '4.5',
      amenities: 'Free WiFi, Restaurant, Shuttle'
    },
    {
      name: `Holiday Inn ${destination}`,
      distance: '5km from airport',
      price: 'USD 95/night',
      rating: '4.2',
      amenities: 'Breakfast included, Pool'
    }
  ];
}

module.exports = router;
