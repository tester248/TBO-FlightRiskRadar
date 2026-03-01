const axios = require('axios').default;
const logger = require('../utils/logger');

/**
 * OpenSkyService — Historical flight data from OpenSky Network via Trino SQL
 * 
 * Data Source: https://opensky-network.org/data/trino
 * Cost: FREE (no API key required)
 * Coverage: 2016 - present
 */
class OpenSkyService {
  constructor() {
    this.trinoHost = 'trino.opensky-network.org';
    this.trinoPort = 443;
    this.trinoCatalog = 'minio';
    this.trinoSchema = 'osky';
    this.baseUrl = `https://${this.trinoHost}:${this.trinoPort}`;
    
    // IATA to ICAO airport code mapping
    this.iataToIcaoMap = {
      // Major airports
      'DXB': 'OMDB', 'DEL': 'VIDP', 'BOM': 'VABB', 'BLR': 'VOBL',
      'MAA': 'VOMM', 'CCU': 'VECC', 'HYD': 'VOHS', 'AMD': 'VAAH',
      'JFK': 'KJFK', 'LAX': 'KLAX', 'ORD': 'KORD', 'ATL': 'KATL',
      'LHR': 'EGLL', 'CDG': 'LFPG', 'FRA': 'EDDF', 'AMS': 'EHAM',
      'SIN': 'WSSS', 'HKG': 'VHHH', 'NRT': 'RJAA', 'ICN': 'RKSI',
      'SYD': 'YSSY', 'MEL': 'YMML', 'PER': 'YPPH', 'BKK': 'VTBS',
      'KUL': 'WMKK', 'CGK': 'WIII', 'MNL': 'RPLL', 'DOH': 'OTHH',
      'AUH': 'OMAA', 'RUH': 'OERK', 'JED': 'OEJN', 'CAI': 'HECA',
      'IST': 'LTFM', 'DUB': 'EIDW', 'MAD': 'LEMD', 'BCN': 'LEBL',
      'FCO': 'LIRF', 'MXP': 'LIMC', 'ZRH': 'LSZH', 'VIE': 'LOWW',
      'CPH': 'EKCH', 'ARN': 'ESSA', 'HEL': 'EFHK', 'OSL': 'ENGM',
      'LIS': 'LPPT', 'ATH': 'LGAV', 'WAW': 'EPWA', 'PRG': 'LKPR',
      'BUD': 'LHBP', 'OTP': 'LROP', 'SOF': 'LBSF', 'BEG': 'LYBE',
    };
  }

  /**
   * Convert IATA airport code to ICAO
   * @param {string} iataCode - 3-letter IATA code (e.g., 'DXB')
   * @returns {string} - 4-letter ICAO code (e.g., 'OMDB')
   */
  iataToIcao(iataCode) {
    const code = iataCode.toUpperCase();
    return this.iataToIcaoMap[code] || code;
  }

  /**
   * Execute a Trino SQL query via REST API
   * @private
   */
  async _executeQuery(sql) {
    try {
      logger.debug(`[OpenSky] Executing query: ${sql.substring(0, 100)}...`);
      
      // Step 1: Submit query
      const submitResponse = await axios.post(
        `${this.baseUrl}/v1/statement`,
        sql,
        {
          headers: {
            'X-Trino-User': 'flightriskradar',
            'X-Trino-Catalog': this.trinoCatalog,
            'X-Trino-Schema': this.trinoSchema,
            'Content-Type': 'text/plain',
          },
          timeout: 60000, // 60 second timeout
        }
      );

      let nextUri = submitResponse.data.nextUri;
      let queryState = submitResponse.data.stats?.state;

      // Step 2: Poll for results
      let pollCount = 0;
      const maxPolls = 30; // Max 30 polls (30 seconds)

      while (nextUri && queryState !== 'FINISHED' && pollCount < maxPolls) {
        await this._sleep(1000); // Wait 1 second between polls
        
        const pollResponse = await axios.get(nextUri, {
          headers: {
            'X-Trino-User': 'flightriskradar',
          },
          timeout: 60000,
        });

        nextUri = pollResponse.data.nextUri;
        queryState = pollResponse.data.stats?.state;

        // Check if we have data
        if (pollResponse.data.data && pollResponse.data.data.length > 0) {
          logger.debug(`[OpenSky] Query completed, ${pollResponse.data.data.length} rows returned`);
          return pollResponse.data.data;
        }

        pollCount++;
      }

      if (pollCount >= maxPolls) {
        logger.warn('[OpenSky] Query timeout - exceeded max polling attempts');
        return [];
      }

      logger.debug('[OpenSky] Query completed with no data');
      return [];

    } catch (error) {
      if (error.code === 'ECONNABORTED') {
        logger.warn('[OpenSky] Query timeout - connection aborted');
      } else {
        logger.error(`[OpenSky] Query execution failed: ${error.message}`);
      }
      return [];
    }
  }

  /**
   * Sleep helper for polling
   * @private
   */
  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get historical route statistics
   * @param {string} originIata - Origin airport IATA code (e.g., 'DXB')
   * @param {string} destIata - Destination airport IATA code (e.g., 'DEL')
   * @param {number} monthsBack - Number of months to look back (default: 6)
   * @returns {Promise<Object>}
   */
  async getRouteStatistics(originIata, destIata, monthsBack = 6) {
    const originIcao = this.iataToIcao(originIata);
    const destIcao = this.iataToIcao(destIata);

    // Calculate date range
    const endDate = new Date();
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - monthsBack);

    const startDateStr = startDate.toISOString().split('T')[0];
    const endDateStr = endDate.toISOString().split('T')[0];

    logger.info(`[OpenSky] Querying route: ${originIata} (${originIcao}) → ${destIata} (${destIcao}), period: ${startDateStr} to ${endDateStr}`);

    const sql = `
      SELECT 
        COUNT(*) as total_flights,
        AVG(CASE 
          WHEN lastcontact - firstseen > 0 
          THEN (lastcontact - firstseen) / 60.0 
          ELSE NULL 
        END) as avg_flight_time_minutes
      FROM state_vectors_data4
      WHERE day >= DATE '${startDateStr}'
        AND day <= DATE '${endDateStr}'
        AND estdepartureairport = '${originIcao}'
        AND estarrivalairport = '${destIcao}'
    `;

    const results = await this._executeQuery(sql);

    if (results && results.length > 0) {
      const row = results[0];
      const totalFlights = row[0] || 0;
      const avgFlightTime = row[1] || 0;

      // Calculate reliability score (0-100, higher is better)
      // More flights = more reliable route
      const reliabilityScore = Math.min(100, (totalFlights / 100) * 100);

      // Calculate delay risk (0-100, higher is worse)
      // If we have very few historical flights, assume moderate risk
      let delayRisk = 50; // Neutral
      if (totalFlights > 50) {
        delayRisk = 20; // Good - well-established route
      } else if (totalFlights > 10) {
        delayRisk = 40; // Moderate
      } else if (totalFlights > 0) {
        delayRisk = 60; // Higher risk - infrequent route
      } else {
        delayRisk = 70; // High risk - no historical data
      }

      logger.info(`[OpenSky] ✅ Found ${totalFlights} historical flights, reliability: ${reliabilityScore}/100, delay risk: ${delayRisk}/100`);

      return {
        totalFlights,
        avgFlightTimeMinutes: Math.round(avgFlightTime),
        reliabilityScore,
        delayRisk,
        historicalDelayRate: delayRisk / 100, // Convert to 0-1 scale
        dataAvailable: true,
        dateRange: `${startDateStr} to ${endDateStr}`,
        route: `${originIata} → ${destIata}`,
      };
    } else {
      logger.warn(`[OpenSky] ⚠️  No historical data found for ${originIata} → ${destIata}`);
      
      // Return neutral values when no data
      return {
        totalFlights: 0,
        avgFlightTimeMinutes: 0,
        reliabilityScore: 50, // Neutral
        delayRisk: 50, // Neutral
        historicalDelayRate: 0.5, // 50% risk
        dataAvailable: false,
        dateRange: `${startDateStr} to ${endDateStr}`,
        route: `${originIata} → ${destIata}`,
      };
    }
  }

  /**
   * Get airport traffic volume for a specific date
   * @param {string} airportIata - Airport IATA code
   * @param {string} date - Date in YYYY-MM-DD format
   * @returns {Promise<Object>}
   */
  async getAirportTraffic(airportIata, date) {
    const airportIcao = this.iataToIcao(airportIata);

    const sql = `
      SELECT 
        COUNT(DISTINCT icao24) as unique_aircraft,
        COUNT(*) as total_observations
      FROM state_vectors_data4
      WHERE day = DATE '${date}'
        AND (estdepartureairport = '${airportIcao}' OR estarrivalairport = '${airportIcao}')
    `;

    const results = await this._executeQuery(sql);

    if (results && results.length > 0) {
      const row = results[0];
      const uniqueAircraft = row[0] || 0;
      const totalObservations = row[1] || 0;

      // Estimate flights (rough approximation)
      const estimatedFlights = Math.round(uniqueAircraft * 0.7);

      return {
        uniqueAircraft,
        estimatedFlights,
        congestionLevel: estimatedFlights > 500 ? 'high' : estimatedFlights > 200 ? 'medium' : 'low',
        dataAvailable: totalObservations > 0,
      };
    }

    return {
      uniqueAircraft: 0,
      estimatedFlights: 0,
      congestionLevel: 'unknown',
      dataAvailable: false,
    };
  }
}

module.exports = new OpenSkyService();
