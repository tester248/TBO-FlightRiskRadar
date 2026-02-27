const flightService = require('../services/flightService');
const catchAsync    = require('../utils/catchAsync');

/**
 * FlightController — thin HTTP layer.
 * Delegates all data operations to flightService.
 */

/**
 * POST /api/flights
 * Create a new flight record.
 */
const createFlight = catchAsync(async (req, res) => {
  const flight = await flightService.createFlight(req.body, req.user._id);

  res.status(201).json({
    status:  'success',
    message: 'Flight created successfully.',
    data:    { flight },
  });
});

/**
 * GET /api/flights
 * Retrieve paginated list of flights with optional filters.
 *
 * Query params: page, limit, sortBy, origin, destination, status, airline, dateFrom, dateTo
 */
const getAllFlights = catchAsync(async (req, res) => {
  const result = await flightService.getAllFlights(req.query);

  res.status(200).json({
    status: 'success',
    data:   result,
  });
});

/**
 * GET /api/flights/:id
 * Retrieve a single flight by id.
 */
const getFlightById = catchAsync(async (req, res) => {
  const flight = await flightService.getFlightById(req.params.id);

  res.status(200).json({
    status: 'success',
    data:   { flight },
  });
});

/**
 * PATCH /api/flights/:id
 * Update a flight record.
 */
const updateFlight = catchAsync(async (req, res) => {
  const flight = await flightService.updateFlight(req.params.id, req.body);

  res.status(200).json({
    status:  'success',
    message: 'Flight updated successfully.',
    data:    { flight },
  });
});

/**
 * DELETE /api/flights/:id
 * Soft-delete: marks the flight as cancelled.
 */
const deleteFlight = catchAsync(async (req, res) => {
  await flightService.deleteFlight(req.params.id);

  res.status(200).json({
    status:  'success',
    message: 'Flight cancelled successfully.',
  });
});

module.exports = { createFlight, getAllFlights, getFlightById, updateFlight, deleteFlight };
