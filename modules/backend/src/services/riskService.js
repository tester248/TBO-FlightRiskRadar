const axios          = require('axios').default;
const flightRepository = require('../repositories/flightRepository');
const riskRepository   = require('../repositories/riskRepository');
const groqService      = require('./groqService');
const AppError         = require('../utils/AppError');
const logger           = require('../utils/logger');
const config           = require('../config');

/**
 * RiskService — Core risk scoring engine.
 *
 * Risk Score = Σ(factor_score × factor_weight)
 *
 * Weights (from config.riskWeights):
 *   Historical delay/cancellation rate  →  40%
 *   Weather conditions                  →  30%
 *   Route reliability / frequency       →  20%
 *   Airline on-time performance         →  10%
 *
 * Clean Architecture: no Mongoose, no controllers, no HTTP objects.
 */
class RiskService {

  // ─────────────────────────────────────────────────────────
  // Public API
  // ─────────────────────────────────────────────────────────

  /**
   * Calculate and persist a risk score for a stored flight document.
   * Upserts the RiskScore document and links it to the Flight.
   *
   * @param {string} flightId  MongoDB ObjectId
   * @returns {Promise<RiskScore>}
   */
  async calculateForFlight(flightId) {
    const flight = await flightRepository.findById(flightId);
    if (!flight) {
      throw new AppError(`Flight "${flightId}" not found.`, 404);
    }

    const scoreData = await this._computeScoreData(
      flight.origin?.latitude,
      flight.origin?.longitude,
      {
        historicalDelayRate:     0.22,  // TODO: query OpenSky / BTS
        routeFrequencyScore:     0.78,
        airlinePerformanceScore: 0.81,
      }
    );

    const riskScoreDoc = await riskRepository.upsertForFlight(flightId, scoreData);

    // Back-link — keep Flight.riskScore current
    await flightRepository.updateById(flightId, { riskScore: riskScoreDoc._id });

    logger.info(
      `[RiskService] Scored flight ${flight.flightNumber}: ${scoreData.overallScore}/100 (${scoreData.riskLevel})`
    );

    return riskScoreDoc;
  }

  /**
   * Ephemeral "what-if" calculation — not persisted.
   * Accepts raw factor inputs from the frontend.
   *
   * @param {object} payload
   * @returns {Promise<object>}
   */
  async calculateFromPayload(payload) {
    const {
      origin,
      originCode = 'Origin',
      destinationCode = 'Destination',
      historicalDelayRate     = 0.5,
      routeFrequencyScore     = 0.5,
      airlinePerformanceScore = 0.7,
    } = payload;

    return this._computeScoreData(
      origin?.latitude,
      origin?.longitude,
      { historicalDelayRate, routeFrequencyScore, airlinePerformanceScore },
      originCode,
      destinationCode
    );
  }

  /**
   * Retrieve the stored risk score for a flight.
   * @param {string} flightId
   */
  async getRiskByFlightId(flightId) {
    const score = await riskRepository.findByFlightId(flightId);
    if (!score) {
      throw new AppError(
        `No risk score found for flight "${flightId}". Run POST /api/risk/calculate first.`,
        404
      );
    }
    return score;
  }

  /**
   * Fetch all high-risk flights for monitoring.
   * @param {number} [threshold=70]
   */
  async getHighRiskFlights(threshold = 70) {
    return riskRepository.findHighRisk(threshold);
  }

  // ─────────────────────────────────────────────────────────
  // Private: Core scoring engine
  // ─────────────────────────────────────────────────────────

  /**
   * Main computation that assembles all four factors into a score.
   * @private
   */
  async _computeScoreData(lat, lon, { historicalDelayRate, routeFrequencyScore, airlinePerformanceScore }, originCode = 'Origin', destinationCode = 'Destination') {
    const { riskWeights: W } = config;

    // Run weather fetch concurrently with synchronous calculations
    const [weatherData] = await Promise.all([
      this._fetchWeather(lat, lon),
    ]);

    const factors = {
      historical: this._buildFactor(
        Math.round(historicalDelayRate * 100),
        W.historical,
        `Historical delay rate: ${(historicalDelayRate * 100).toFixed(1)}%`
      ),
      weather: this._buildFactor(
        this._computeWeatherScore(weatherData),
        W.weather,
        weatherData
          ? `Wind ${weatherData.wind?.speed ?? '?'} m/s · Visibility ${weatherData.visibility ?? '?'} m · ${weatherData.weather?.[0]?.description ?? 'n/a'}`
          : 'Weather data unavailable — neutral score applied'
      ),
      route: this._buildFactor(
        Math.round((1 - routeFrequencyScore) * 100),
        W.route,
        `Route reliability: ${(routeFrequencyScore * 100).toFixed(1)}%`
      ),
      airline: this._buildFactor(
        Math.round((1 - airlinePerformanceScore) * 100),
        W.airline,
        `Airline on-time rate: ${(airlinePerformanceScore * 100).toFixed(1)}%`
      ),
    };

    const overallScore = Math.round(
      factors.historical.weightedScore +
      factors.weather.weightedScore    +
      factors.route.weightedScore      +
      factors.airline.weightedScore
    );

    const riskLevel = this._getRiskLevel(overallScore);

    // Generate AI-powered summary using Groq (or fallback to template)
    const summary = await this._buildAISummary(overallScore, riskLevel, factors, originCode, destinationCode);

    return {
      overallScore,
      riskLevel,
      factors,
      summary,
      insuranceRecommendation: this._insuranceRecommendation(overallScore),
      calculatedAt:            new Date(),
    };
  }

  // ─────────────────────────────────────────────────────────
  // Private: Weather helpers
  // ─────────────────────────────────────────────────────────

  async _fetchWeather(lat, lon) {
    if (!lat || !lon || !config.openWeather?.apiKey) return null;
    try {
      const { data } = await axios.get(`${config.openWeather.baseUrl}/weather`, {
        params: { lat, lon, appid: config.openWeather.apiKey, units: 'metric' },
        timeout: config.openWeather.timeout || 5000,
      });
      return data;
    } catch (err) {
      logger.warn(`[RiskService] Weather API unavailable: ${err.message}`);
      return null;
    }
  }

  /**
   * Converts raw OpenWeather data → 0–100 risk score.
   * Higher = worse conditions.
   * @private
   */
  _computeWeatherScore(data) {
    if (!data) return 40;   // Neutral score when unavailable

    let score = 0;
    const windSpeed  = data.wind?.speed  ?? 0;
    const visibility = data.visibility   ?? 10000;
    const weatherId  = data.weather?.[0]?.id ?? 800;  // 800 = clear sky

    // Wind (m/s)
    if      (windSpeed > 20) score += 40;
    else if (windSpeed > 14) score += 25;
    else if (windSpeed > 8)  score += 10;

    // Visibility (metres)
    if      (visibility < 500)   score += 40;
    else if (visibility < 1000)  score += 25;
    else if (visibility < 5000)  score += 10;

    // Weather conditions (WMO codes)
    if      (weatherId < 300)  score += 30;  // Thunderstorm (2xx)
    else if (weatherId < 600 && weatherId >= 500) score += 10;  // Rain (5xx)
    else if (weatherId < 700)  score += 20;  // Snow (6xx)
    else if (weatherId < 800)  score += 15;  // Fog / mist (7xx)

    return Math.min(score, 100);
  }

  // ─────────────────────────────────────────────────────────
  // Private: Score assembly helpers
  // ─────────────────────────────────────────────────────────

  _buildFactor(score, weight, details = '') {
    const clamped = Math.min(Math.max(Math.round(score), 0), 100);
    return {
      score:         clamped,
      weight,
      weightedScore: Math.round(clamped * weight * 10) / 10,
      details,
    };
  }

  _getRiskLevel(score) {
    for (const level of Object.values(config.riskLevels)) {
      if (score >= level.min && score <= level.max) return level.label;
    }
    return 'High';
  }

  /**
   * Generate AI-powered summary using Groq
   * Falls back to template if Groq is unavailable
   * @private
   */
  async _buildAISummary(score, level, factors, origin = 'Origin', destination = 'Destination') {
    try {
      // Try to use Groq AI for natural language explanation
      const aiSummary = await groqService.generateRiskExplanation({
        origin,
        destination,
        riskScore: score,
        riskLevel: level,
        factors,
      });

      return aiSummary;
    } catch (error) {
      logger.warn(`[RiskService] Groq failed, using template: ${error.message}`);
      return this._buildSummary(score, level, factors);
    }
  }

  /**
   * Template-based summary (fallback when AI is unavailable)
   * @private
   */
  _buildSummary(score, level, factors) {
    const [dominantName] = Object.entries(factors)
      .sort((a, b) => b[1].weightedScore - a[1].weightedScore)[0];

    const advice =
      level === 'High'   ? 'Travel insurance is strongly recommended.' :
      level === 'Medium' ? 'Consider purchasing travel insurance.' :
                           'Risk appears low — insurance is optional.';

    return `Overall risk: ${score}/100 (${level}). Primary driver: ${dominantName}. ${advice}`;
  }

  _insuranceRecommendation(score) {
    if (score >= 70) {
      return {
        recommended: true,
        reason: 'High disruption probability. Travel insurance is strongly recommended to cover delays, cancellations, and rebooking costs.',
      };
    }
    if (score >= 30) {
      return {
        recommended: true,
        reason: 'Moderate disruption risk. Travel insurance is advisable.',
      };
    }
    return {
      recommended: false,
      reason: 'Low risk detected. Travel insurance is optional.',
    };
  }
}

module.exports = new RiskService();
