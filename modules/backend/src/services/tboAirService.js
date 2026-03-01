const axios = require('axios').default;
const logger = require('../utils/logger');

/**
 * TBO Air API Service
 * Handles authentication and flight search via TBO Air API
 */
class TBOAirService {
  constructor() {
    this.authUrl = 'http://Sharedapi.tektravels.com/SharedData.svc/rest/Authenticate';
    this.searchUrl = 'http://api.tektravels.com/BookingEngineService_Air/AirService.svc/rest/Search';
    this.credentials = {
      ClientId: 'ApiIntegrationNew',
      UserName: 'Hackathon',
      Password: 'Hackathon@1234',
      EndUserIp: '1.1.1.1'
    };
    this.tokenCache = {
      token: null,
      expiresAt: null
    };
  }

  /**
   * Authenticate with TBO API and get token
   * Token is cached for 30 minutes
   */
  async authenticate() {
    // Return cached token if still valid
    if (this.tokenCache.token && this.tokenCache.expiresAt > Date.now()) {
      logger.debug('Using cached TBO token');
      return this.tokenCache.token;
    }

    try {
      logger.info('Authenticating with TBO Air API...');
      const response = await axios.post(this.authUrl, this.credentials, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 10000
      });

      if (response.data && response.data.TokenId) {
        this.tokenCache.token = response.data.TokenId;
        // Cache for 25 minutes (server says 30, we refresh at 25 to be safe)
        this.tokenCache.expiresAt = Date.now() + (25 * 60 * 1000);
        logger.info('✅ TBO authentication successful');
        return this.tokenCache.token;
      }

      throw new Error('No TokenId returned from authentication');
    } catch (error) {
      logger.error(`TBO authentication failed: ${error.message}`);
      throw new Error(`Failed to authenticate with TBO: ${error.message}`);
    }
  }

  /**
   * Search for flights between origin and destination
   * @param {Object} params - Search parameters
   * @param {string} params.origin - Origin IATA code (e.g., 'DXB')
   * @param {string} params.destination - Destination IATA code (e.g., 'DEL')
   * @param {string} params.date - Flight date in YYYY-MM-DD format
   * @param {number} params.adults - Number of adult passengers (default: 1)
   * @returns {Promise<Array>} Formatted flight results
   */
  async searchFlights({ origin, destination, date, adults = 1 }) {
    try {
      // Get authentication token
      const token = await this.authenticate();

      // Format date for TBO API (YYYY-MM-DDTHH:mm:ss)
      const flightDate = `${date}T00:00:00`;

      const searchPayload = {
        EndUserIp: this.credentials.EndUserIp,
        TokenId: token,
        AdultCount: adults,
        ChildCount: 0,
        InfantCount: 0,
        DirectFlight: false,
        OneStopFlight: false,
        JourneyType: 1, // 1 = One way, 2 = Round trip
        PreferredAirlines: null,
        Segments: [
          {
            Origin: origin.toUpperCase(),
            Destination: destination.toUpperCase(),
            FlightCabinClass: 1, // 1 = Economy
            PreferredDepartureTime: flightDate,
            PreferredArrivalTime: flightDate
          }
        ],
        Sources: null
      };

      logger.info(`Searching flights: ${origin} → ${destination} on ${date}`);
      const response = await axios.post(this.searchUrl, searchPayload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 60000 // TBO can take 30-60 seconds
      });

      if (!response.data || !response.data.Response) {
        throw new Error('Invalid response from TBO Air API');
      }

      const { Response } = response.data;

      if (Response.Error && Response.Error.ErrorCode !== 0) {
        throw new Error(Response.Error.ErrorMessage || 'TBO API error');
      }

      // Extract and format flight results
      const flights = this._formatFlightResults(Response.Results);
      logger.info(`✅ Found ${flights.length} flights`);
      
      return flights;

    } catch (error) {
      logger.error(`TBO flight search failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Format raw TBO API results into simplified flight objects
   * @private
   */
  _formatFlightResults(results) {
    if (!results || !Array.isArray(results) || results.length === 0) {
      return [];
    }

    const flights = [];

    // TBO returns results in arrays, flatten them
    results.forEach(resultSet => {
      if (!resultSet || !Array.isArray(resultSet)) return;

      resultSet.forEach(flight => {
        try {
          const segments = flight.Segments?.[0] || [];
          if (segments.length === 0) return;

          const firstSegment = segments[0];
          const lastSegment = segments[segments.length - 1];

          flights.push({
            // Flight identity
            airline: firstSegment.Airline?.AirlineName || 'Unknown',
            airlineCode: firstSegment.Airline?.AirlineCode || '',
            flightNumber: firstSegment.Airline?.FlightNumber || '',
            
            // Route
            origin: firstSegment.Origin?.Airport?.AirportCode || '',
            destination: lastSegment.Destination?.Airport?.AirportCode || '',
            
            // Times
            departureTime: firstSegment.Origin?.DepTime || '',
            arrivalTime: lastSegment.Destination?.ArrTime || '',
            duration: flight.Segments[0]?.reduce((sum, seg) => sum + (seg.Duration || 0), 0) || 0,
            
            // Pricing
            price: flight.Fare?.PublishedFare || 0,
            currency: flight.Fare?.Currency || 'INR',
            
            // Additional info
            stops: segments.length - 1,
            cabinClass: firstSegment.CabinClass || 1,
            isRefundable: flight.IsRefundable || false,
            
            // TBO specific
            resultIndex: flight.ResultIndex,
            traceId: flight.TraceId
          });
        } catch (err) {
          logger.warn(`Failed to format flight: ${err.message}`);
        }
      });
    });

    // Sort by price (lowest first)
    return flights.sort((a, b) => a.price - b.price);
  }

  /**
   * Get fare rules and details for a specific flight
   * @param {string} resultIndex - Flight result index from search
   */
  async getFlightDetails(resultIndex) {
    // TODO: Implement FareRule and FareQuote endpoints
    logger.info(`Getting details for flight ${resultIndex}`);
    return { message: 'Flight details endpoint not yet implemented' };
  }
}

module.exports = new TBOAirService();
