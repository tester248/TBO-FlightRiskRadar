const Joi = require('joi');

const mongoId = Joi.string()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({ 'string.pattern.base': 'Must be a valid MongoDB ObjectId.' });

const rateFraction = (label) =>
  Joi.number()
    .min(0)
    .max(1)
    .optional()
    .messages({
      'number.min': `${label} must be between 0 and 1.`,
      'number.max': `${label} must be between 0 and 1.`,
    });

/**
 * POST /api/risk/calculate
 *
 * Two valid shapes:
 *   A) { flightId }  — calculate for a stored flight document
 *   B) Raw payload   — ephemeral "what-if" calculation
 */
const calculateRiskSchema = Joi.object({
  // ── Option A ───────────────────────────────────────────
  flightId: mongoId.optional(),

  // ── Option B fields (required only when flightId absent) ──
  origin: Joi.when('flightId', {
    is:        Joi.exist(),
    then:      Joi.optional(),
    otherwise: Joi.object({
      iataCode:  Joi.string().pattern(/^[A-Za-z]{3,4}$/).uppercase().required()
        .messages({ 'any.required': 'origin.iataCode is required when flightId is absent.' }),
      latitude:  Joi.number().min(-90).max(90).optional(),
      longitude: Joi.number().min(-180).max(180).optional(),
    }).required()
      .messages({ 'any.required': 'origin is required when flightId is absent.' }),
  }),

  destination: Joi.when('flightId', {
    is:        Joi.exist(),
    then:      Joi.optional(),
    otherwise: Joi.object({
      iataCode: Joi.string().pattern(/^[A-Za-z]{3,4}$/).uppercase().required()
        .messages({ 'any.required': 'destination.iataCode is required when flightId is absent.' }),
    }).required(),
  }),

  airline: Joi.object({
    name: Joi.string().trim().optional(),
    iata: Joi.string().pattern(/^[A-Za-z]{2}$/).uppercase().optional(),
  }).optional(),

  historicalDelayRate:     rateFraction('historicalDelayRate'),
  routeFrequencyScore:     rateFraction('routeFrequencyScore'),
  airlinePerformanceScore: rateFraction('airlinePerformanceScore'),
})
  .options({ stripUnknown: true })
  .or('flightId', 'origin')   // At minimum one of these must be present
  .messages({
    'object.missing': 'Provide either a flightId or origin/destination fields.',
  });

/**
 * GET /api/risk/flight/:flightId — param schema
 */
const flightIdParamSchema = Joi.object({
  flightId: mongoId.required().messages({
    'any.required': 'flightId path parameter is required.',
  }),
});

module.exports = { calculateRiskSchema, flightIdParamSchema };
