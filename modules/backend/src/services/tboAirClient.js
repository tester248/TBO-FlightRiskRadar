/**
 * TBO Air API Client
 * Handles authentication and flight search requests
 */

const axios = require('axios').default;
const logger = require('../utils/logger');

class TBOAirClient {
  constructor() {
    this.baseUrl = process.env.TBO_AIR_BASE_URL || 'http://api.tektravels.com/BookingEngineService_Air/AirService.svc/rest';
    this.authUrl = process.env.TBO_AUTH_URL || 'http://Sharedapi.tektravels.com/SharedData.svc/rest';
    this.username = process.env.TBO_AIR_USERNAME || 'Hackathontest';
    this.password = process.env.TBO_AIR_PASSWORD || 'Hackathon@3105';
    this.endUserIp = '1.1.1.1';
    
    // Token cache
    this.token = null;
    this.tokenExpiry = null;
  }

  /**
   * Authenticate and get access token
   */
  async authenticate() {
    // Return cached token if still valid
    if (this.token && this.tokenExpiry && Date.now() < this.tokenExpiry) {
      return this.token;
    }

    try {
      logger.info('[TBOAir] Authenticating...');
      
      const response = await axios.post(
        `${this.authUrl}/Authenticate`,
        {
          ClientId: this.username,
          UserName: this.username,
          Password: this.password,
          EndUserIp: this.endUserIp
        },
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 10000
        }
      );

      if (response.data && response.data.TokenId) {
        this.token = response.data.TokenId;
        // Token valid for 30 minutes, expire in 25 to be safe
        this.tokenExpiry = Date.now() + (25 * 60 * 1000);
        logger.info('[TBOAir] Authentication successful');
        return this.token;
      }

      throw new Error('No TokenId in response');
    } catch (error) {
      logger.error(`[TBOAir] Authentication failed: ${error.message}`);
      throw new Error('TBO API authentication failed');
    }
  }

  /**
   * Search flights
   */
  async searchFlights(params) {
    const { origin, destination, date, adults = 1, children = 0, infants = 0 } = params;

    try {
      // Get token first
      const token = await this.authenticate();

      logger.info(`[TBOAir] Searching flights: ${origin} → ${destination} on ${date}`);

      const searchPayload = {
        EndUserIp: this.endUserIp,
        TokenId: token,
        AdultCount: adults,
        ChildCount: children,
        InfantCount: infants,
        DirectFlight: false,
        OneStopFlight: false,
        JourneyType: 1, // One way
        PreferredAirlines: null,
        Segments: [
          {
            Origin: origin.toUpperCase(),
            Destination: destination.toUpperCase(),
            FlightCabinClass: 1, // Economy
            PreferredDepartureTime: `${date}T00:00:00`,
            PreferredArrivalTime: `${date}T00:00:00`
          }
        ],
        Sources: null
      };

      const response = await axios.post(
        `${this.baseUrl}/Search`,
        searchPayload,
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 60000 // TBO can be slow
        }
      );

      if (response.data && response.data.Response) {
        const results = response.data.Response.Results;
        if (!results || results.length === 0) {
          logger.warn('[TBOAir] No flights found');
          return [];
        }

        // Parse and standardize flight data
        return this.parseFlights(results);
      }

      return [];
    } catch (error) {
      logger.error(`[TBOAir] Search failed: ${error.message}`);
      // Return empty array instead of throwing to allow demo with mock data
      return [];
    }
  }

  /**
   * Parse TBO flight response into standardized format
   */
  parseFlights(results) {
    const flights = [];

    for (const result of results) {
      if (!result || !Array.isArray(result)) continue;

      for (const option of result) {
        if (!option.Segments) continue;

        const firstSegment = option.Segments[0]?.[0];
        if (!firstSegment) continue;

        flights.push({
          airline: firstSegment.Airline?.AirlineName || 'Unknown',
          airlineCode: firstSegment.Airline?.AirlineCode || '',
          flightNumber: firstSegment.Airline?.FlightNumber || '',
          origin: firstSegment.Origin?.Airport?.AirportCode || '',
          destination: firstSegment.Destination?.Airport?.AirportCode || '',
          departureTime: firstSegment.Origin?.DepTime || '',
          arrivalTime: firstSegment.Destination?.ArrTime || '',
          duration: `${Math.floor(firstSegment.Duration / 60)}h ${firstSegment.Duration % 60}m`,
          price: option.Fare?.Currency + ' ' + Math.round(option.Fare?.PublishedFare || 0),
          cabinClass: firstSegment.CabinClass || 'Economy',
          stops: option.Segments[0].length - 1,
          isRefundable: option.IsRefundable || false
        });
      }
    }

    logger.info(`[TBOAir] Parsed ${flights.length} flights`);
    return flights;
  }
}

module.exports = new TBOAirClient();
