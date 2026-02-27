const BaseRepository = require('./baseRepository');
const RiskScore      = require('../models/RiskScore');

/**
 * RiskRepository — Domain-specific queries for the RiskScore collection.
 */
class RiskRepository extends BaseRepository {
  constructor() {
    super(RiskScore);
  }

  /**
   * Upsert a risk score document for a given flight.
   * Creating or replacing is idempotent — re-calculation always gives fresh data.
   *
   * @param {string} flightId
   * @param {object} scoreData
   * @returns {Promise<RiskScore>}
   */
  async upsertForFlight(flightId, scoreData) {
    return this.Model.findOneAndUpdate(
      { flight: flightId },
      { ...scoreData, flight: flightId, calculatedAt: new Date() },
      { new: true, upsert: true, runValidators: true }
    ).exec();
  }

  /**
   * Get the most recent risk score for a flight.
   * @param {string} flightId
   */
  async findByFlightId(flightId) {
    return this.findOne(
      { flight: flightId },
      {
        populate: [{ path: 'flight', select: 'flightNumber airline origin destination' }],
      }
    );
  }

  /**
   * Aggregate: distribution of risk levels across all scored flights.
   */
  async riskLevelDistribution() {
    return this.aggregate([
      {
        $group: {
          _id:   '$riskLevel',
          count: { $sum: 1 },
          avgScore: { $avg: '$overallScore' },
        },
      },
      { $sort: { avgScore: 1 } },
    ]);
  }

  /**
   * Fetch high-risk flights (score ≥ threshold) for monitoring dashboards.
   * @param {number} [threshold=70]
   * @param {number} [limit=50]
   */
  async findHighRisk(threshold = 70, limit = 50) {
    return this.findMany(
      { overallScore: { $gte: threshold } },
      {
        sort:     '-overallScore',
        limit,
        populate: [{ path: 'flight', select: 'flightNumber airline origin destination scheduledDeparture status' }],
        lean:     true,
      }
    );
  }
}

module.exports = new RiskRepository();
