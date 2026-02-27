const { Router } = require('express');

const {
  createFlight,
  getAllFlights,
  getFlightById,
  updateFlight,
  deleteFlight,
} = require('../controllers/flightController');

const { protect, restrictTo }               = require('../middleware/auth');
const validate                               = require('../middleware/validate');
const { auditLogger, captureChangedFields }  = require('../middleware/auditLogger');
const {
  createFlightSchema,
  updateFlightSchema,
  flightQuerySchema,
}                                            = require('../validators/flightValidator');

const router = Router();

// All flight routes require authentication
router.use(protect);

// @route  POST /api/flights
// @access Private
router.post(
  '/',
  validate(createFlightSchema),
  auditLogger('FLIGHT_CREATE', 'Flight'),
  createFlight
);

// @route  GET /api/flights
// @access Private
router.get(
  '/',
  validate(flightQuerySchema, 'query'),
  auditLogger('FLIGHT_READ_ALL', 'Flight'),
  getAllFlights
);

// @route  GET /api/flights/:id
// @access Private
router.get(
  '/:id',
  auditLogger('FLIGHT_READ', 'Flight'),
  getFlightById
);

// @route  PATCH /api/flights/:id
// @access Private
router.patch(
  '/:id',
  validate(updateFlightSchema),
  captureChangedFields,
  auditLogger('FLIGHT_UPDATE', 'Flight'),
  updateFlight
);

// @route  DELETE /api/flights/:id  (soft delete)
// @access Private — admin only
router.delete(
  '/:id',
  restrictTo('admin'),
  auditLogger('FLIGHT_DELETE', 'Flight'),
  deleteFlight
);

module.exports = router;
