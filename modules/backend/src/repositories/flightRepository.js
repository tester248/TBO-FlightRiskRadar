const BaseRepository = require('./baseRepository');
const Flight         = require('../models/Flight');
const config         = require('../config');

/**
 * FlightRepository — Domain-specific queries for the Flight collection.
 */
class FlightRepository extends BaseRepository {
  constructor() {
    super(Flight);
  }

  /**
   * Find flights with rich filtering and pagination.
   *
   * @param {object} rawQuery  Raw req.query object
   * @returns {Promise<{ flights: Flight[], pagination: object }>}
   */
  async findPaginated(rawQuery = {}) {
    const {
      page        = config.pagination.defaultPage,
      limit       = config.pagination.defaultLimit,
      sortBy      = '-scheduledDeparture',
      origin,
      destination,
      status,
      airline,
      dateFrom,
      dateTo,
    } = rawQuery;

    const filter = {};

    if (origin)      filter['origin.iataCode']      = origin.toUpperCase();
    if (destination) filter['destination.iataCode'] = destination.toUpperCase();
    if (status)      filter.status                  = status;
    if (airline)     filter['airline.iata']         = airline.toUpperCase();

    if (dateFrom || dateTo) {
      filter.scheduledDeparture = {};
      if (dateFrom) filter.scheduledDeparture.$gte = new Date(dateFrom);
      if (dateTo)   filter.scheduledDeparture.$lte = new Date(dateTo);
    }

    const safeLimit = Math.min(parseInt(limit, 10), config.pagination.maxLimit);
    const safePage  = Math.max(parseInt(page,  10), 1);
    const skip      = (safePage - 1) * safeLimit;

    const [flights, total] = await Promise.all([
      this.findMany(filter, {
        sort:     sortBy,
        skip,
        limit:    safeLimit,
        populate: [
          { path: 'riskScore', select: 'overallScore riskLevel' },
          { path: 'createdBy', select: 'name email' },
        ],
        lean: true,
      }),
      this.count(filter),
    ]);

    return {
      flights,
      pagination: {
        total,
        page:       safePage,
        limit:      safeLimit,
        totalPages: Math.ceil(total / safeLimit),
        hasNext:    safePage < Math.ceil(total / safeLimit),
        hasPrev:    safePage > 1,
      },
    };
  }

  /**
   * Fetch a single flight with full risk score and creator populated.
   * @param {string} id
   */
  async findByIdWithRelations(id) {
    return this.findById(id, {
      populate: [
        { path: 'riskScore' },
        { path: 'createdBy', select: 'name email role' },
      ],
    });
  }

  /**
   * Check if a flight number already exists on a given date (avoid duplicates).
   * @param {string} flightNumber
   * @param {Date}   departureDate
   */
  async existsByNumberAndDate(flightNumber, departureDate) {
    const start = new Date(departureDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(departureDate);
    end.setHours(23, 59, 59, 999);

    const count = await this.count({
      flightNumber,
      scheduledDeparture: { $gte: start, $lte: end },
    });

    return count > 0;
  }

  /**
   * Soft-delete: mark flight as cancelled.
   * @param {string} id
   */
  async cancel(id) {
    return this.updateById(id, { status: 'cancelled' });
  }

  /**
   * Aggregate: average delay by airline.
   * Returns performance summary for the analytics layer.
   */
  async aggregateAirlinePerformance() {
    return this.aggregate([
      { $match: { actualDeparture: { $exists: true } } },
      {
        $addFields: {
          delayMinutes: {
            $divide: [
              { $subtract: ['$actualDeparture', '$scheduledDeparture'] },
              60000,
            ],
          },
        },
      },
      {
        $group: {
          _id:            '$airline.iata',
          airlineName:    { $first: '$airline.name' },
          totalFlights:   { $sum: 1 },
          avgDelayMinutes: { $avg: '$delayMinutes' },
          cancelledCount: {
            $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
          },
        },
      },
      { $sort: { avgDelayMinutes: 1 } },
    ]);
  }
}

module.exports = new FlightRepository();
