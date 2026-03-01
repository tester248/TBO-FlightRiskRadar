const { Router } = require('express');
const { searchFlights } = require('../controllers/searchController');
const validate = require('../middleware/validate');
const { auditLogger } = require('../middleware/auditLogger');
const Joi = require('joi');

const router = Router();

// Validation schema for flight search
const searchFlightSchema = Joi.object({
  origin: Joi.string().length(3).uppercase().required()
    .messages({
      'string.length': 'Origin must be a 3-letter IATA code',
      'any.required': 'Origin airport code is required'
    }),
  destination: Joi.string().length(3).uppercase().required()
    .messages({
      'string.length': 'Destination must be a 3-letter IATA code',
      'any.required': 'Destination airport code is required'
    }),
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required()
    .messages({
      'string.pattern.base': 'Date must be in YYYY-MM-DD format',
      'any.required': 'Flight date is required'
    }),
  adults: Joi.number().integer().min(1).max(9).default(1)
});

/**
 * @route  POST /api/search
 * @desc   Search flights with risk analysis
 * @access Public (no auth required for demo)
 */
router.post(
  '/',
  validate(searchFlightSchema),
  auditLogger('FLIGHT_SEARCH', 'Search'),
  searchFlights
);

module.exports = router;
