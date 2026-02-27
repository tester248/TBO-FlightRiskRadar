const AppError = require('../utils/AppError');

/**
 * validate — Joi schema validation factory.
 *
 * Returns an Express middleware that validates the specified request source
 * against the provided Joi schema.
 *
 * Usage:
 *   router.post('/register', validate(registerSchema), controller.register)
 *   router.get('/flights',   validate(flightQuerySchema, 'query'), controller.getAll)
 *   router.get('/:id',       validate(idSchema, 'params'), controller.getOne)
 *
 * @param {Joi.Schema} schema        Joi schema to validate against
 * @param {'body'|'query'|'params'} [source='body']  Which req property to validate
 * @returns {Function} Express middleware
 */
const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly:   false,   // Collect ALL errors, not just the first
      allowUnknown: false,   // Reject unexpected keys (source = body/params)
      stripUnknown: source === 'query',  // Strip unknown query params silently
    });

    if (error) {
      const details = error.details.map(({ path, message }) => ({
        field:   path.join('.'),
        message: message.replace(/['"]/g, ''),  // Strip surrounding quotes from Joi messages
      }));

      const summary = details.map((d) => `${d.field}: ${d.message}`).join('; ');
      return next(new AppError(`Validation failed — ${summary}.`, 422));
    }

    // Replace req[source] with the sanitised, coerced Joi output
    req[source] = value;
    next();
  };
};

module.exports = validate;
