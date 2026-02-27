const Joi = require('joi');

// ── Reusable sub-schemas ─────────────────────────────────

const iataCode = Joi.string()
  .pattern(/^[A-Za-z]{3,4}$/)
  .uppercase()
  .messages({
    'string.pattern.base': 'IATA code must be 3–4 letters (e.g. JFK, EGLL).',
  });

const airportSchema = Joi.object({
  iataCode:  iataCode.required().messages({ 'any.required': 'Airport IATA code is required.' }),
  city:      Joi.string().trim().max(100).optional(),
  country:   Joi.string().trim().max(100).optional(),
  latitude:  Joi.number().min(-90).max(90).optional(),
  longitude: Joi.number().min(-180).max(180).optional(),
});

const airlineSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required()
    .messages({ 'any.required': 'Airline name is required.' }),
  iata: iataCode.optional(),
  icao: Joi.string().pattern(/^[A-Za-z]{3}$/).uppercase().optional()
    .messages({ 'string.pattern.base': 'ICAO code must be exactly 3 letters.' }),
});

const aircraftSchema = Joi.object({
  model:        Joi.string().trim().max(50).optional(),
  registration: Joi.string().trim().max(20).optional(),
});

// ── Schemas ──────────────────────────────────────────────

/**
 * POST /api/flights
 */
const createFlightSchema = Joi.object({
  flightNumber: Joi.string()
    .pattern(/^[A-Za-z]{2}\d{1,4}$/)
    .uppercase()
    .required()
    .messages({
      'string.pattern.base': 'Invalid flight number (e.g. AA1234).',
      'any.required':        'Flight number is required.',
    }),

  airline:     airlineSchema.required(),
  origin:      airportSchema.required(),
  destination: airportSchema.required(),

  scheduledDeparture: Joi.date()
    .iso()
    .required()
    .messages({
      'date.base':    'Scheduled departure must be a valid date.',
      'any.required': 'Scheduled departure is required.',
    }),

  scheduledArrival: Joi.date()
    .iso()
    .greater(Joi.ref('scheduledDeparture'))
    .required()
    .messages({
      'date.base':    'Scheduled arrival must be a valid date.',
      'date.greater': 'Scheduled arrival must be after scheduled departure.',
      'any.required': 'Scheduled arrival is required.',
    }),

  actualDeparture: Joi.date().iso().optional(),
  actualArrival:   Joi.date().iso().optional(),

  status: Joi.string()
    .valid('scheduled', 'active', 'landed', 'cancelled', 'diverted', 'delayed')
    .default('scheduled')
    .messages({
      'any.only': 'Invalid flight status.',
    }),

  aircraft: aircraftSchema.optional(),
}).options({ stripUnknown: true });

/**
 * PATCH /api/flights/:id — partial update (all fields optional)
 */
const updateFlightSchema = Joi.object({
  airline:            airlineSchema.optional(),
  origin:             airportSchema.optional(),
  destination:        airportSchema.optional(),
  scheduledDeparture: Joi.date().iso().optional(),
  scheduledArrival:   Joi.date().iso().optional(),
  actualDeparture:    Joi.date().iso().optional(),
  actualArrival:      Joi.date().iso().optional(),
  status:             Joi.string()
    .valid('scheduled', 'active', 'landed', 'cancelled', 'diverted', 'delayed')
    .optional(),
  aircraft: aircraftSchema.optional(),
}).options({ stripUnknown: true });

/**
 * Query param validation for GET /api/flights
 */
const flightQuerySchema = Joi.object({
  page:        Joi.number().integer().min(1).default(1),
  limit:       Joi.number().integer().min(1).max(100).default(20),
  sortBy:      Joi.string().default('-scheduledDeparture'),
  origin:      iataCode.optional(),
  destination: iataCode.optional(),
  status:      Joi.string().valid('scheduled', 'active', 'landed', 'cancelled', 'diverted', 'delayed').optional(),
  airline:     iataCode.optional(),
  dateFrom:    Joi.date().iso().optional(),
  dateTo:      Joi.date().iso().min(Joi.ref('dateFrom')).optional()
    .messages({ 'date.min': 'dateTo must be after dateFrom.' }),
}).options({ stripUnknown: true });

module.exports = { createFlightSchema, updateFlightSchema, flightQuerySchema };
