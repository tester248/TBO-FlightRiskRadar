const flightRepository = require('../repositories/flightRepository');
const AppError         = require('../utils/AppError');

/**
 * FlightService — Flight domain business logic.
 *
 * Strict rule: no Mongoose imports. All data access goes through
 * flightRepository. Business validation lives here; DB queries do not.
 */
class FlightService {
  /**
   * Create a new flight record.
   * @param {object} flightData  Validated flight payload
   * @param {string} userId      Authenticated creator's id
   */
  async createFlight(flightData, userId) {
    // Business rule: no duplicate flight number on the same departure date
    const duplicate = await flightRepository.existsByNumberAndDate(
      flightData.flightNumber,
      flightData.scheduledDeparture
    );

    if (duplicate) {
      throw new AppError(
        `Flight ${flightData.flightNumber} on ${new Date(flightData.scheduledDeparture).toDateString()} already exists.`,
        409
      );
    }

    return flightRepository.create({ ...flightData, createdBy: userId });
  }

  /**
   * Retrieve a paginated list of flights.
   * @param {object} query  Raw req.query — filtering, pagination, sorting
   */
  async getAllFlights(query = {}) {
    return flightRepository.findPaginated(query);
  }

  /**
   * Retrieve a single flight by id with all relations populated.
   * @param {string} id
   */
  async getFlightById(id) {
    const flight = await flightRepository.findByIdWithRelations(id);

    if (!flight) {
      throw new AppError(`Flight with id "${id}" not found.`, 404);
    }

    return flight;
  }

  /**
   * Update flight fields.
   * @param {string} id
   * @param {object} updates
   */
  async updateFlight(id, updates) {
    // Business rule: cannot change flightNumber after creation
    if (updates.flightNumber) {
      throw new AppError('Flight number cannot be changed after creation.', 400);
    }

    const flight = await flightRepository.updateById(id, updates);

    if (!flight) {
      throw new AppError(`Flight with id "${id}" not found.`, 404);
    }

    return flight;
  }

  /**
   * Soft-delete: mark flight as cancelled.
   * @param {string} id
   */
  async deleteFlight(id) {
    const flight = await flightRepository.findById(id);

    if (!flight) {
      throw new AppError(`Flight with id "${id}" not found.`, 404);
    }

    if (flight.status === 'cancelled') {
      throw new AppError('Flight is already cancelled.', 400);
    }

    return flightRepository.cancel(id);
  }

  /**
   * Airline performance analytics.
   */
  async getAirlinePerformance() {
    return flightRepository.aggregateAirlinePerformance();
  }
}

module.exports = new FlightService();
