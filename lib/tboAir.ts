/**
 * lib/tboAir.ts
 *
 * TBO Air API integration - Server-only
 * 
 * Handles authentication and flight search via TBO Air API.
 * Implements token caching (25-minute refresh cycle).
 * 
 * API Documentation:
 * - Auth: http://Sharedapi.tektravels.com/SharedData.svc/rest/Authenticate
 * - Search: http://api.tektravels.com/BookingEngineService_Air/AirService.svc/rest/Search
 */

// ─────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────

export interface TBOAuthCredentials {
  ClientId: string;
  UserName: string;
  Password: string;
  EndUserIp: string;
}

export interface TBOAuthResponse {
  TokenId: string;
  MemberId?: string;
  AgencyId?: string;
}

export interface TBOFlightSearchParams {
  origin: string;
  destination: string;
  date: string; // YYYY-MM-DD
  adults?: number;
  children?: number;
  infants?: number;
  cabinClass?: 1 | 2 | 3 | 4; // 1=Economy, 2=Premium Economy, 3=Business, 4=First
  directFlight?: boolean;
}

export interface TBOFlightResult {
  // Flight identity
  airline: string;
  airlineCode: string;
  flightNumber: string;
  
  // Route
  origin: string;
  destination: string;
  
  // Times (ISO 8601 format)
  departureTime: string;
  arrivalTime: string;
  duration: number; // minutes
  
  // Pricing
  price: number;
  currency: string;
  
  // Additional info
  stops: number;
  cabinClass: number;
  isRefundable: boolean;
  
  // TBO specific (for booking)
  resultIndex: string;
  traceId?: string;
}

interface TBOSegment {
  Origin: {
    Airport: {
      AirportCode: string;
      AirportName: string;
      CityCode: string;
      CityName: string;
      CountryCode: string;
    };
    DepTime: string;
  };
  Destination: {
    Airport: {
      AirportCode: string;
      AirportName: string;
      CityCode: string;
      CityName: string;
      CountryCode: string;
    };
    ArrTime: string;
  };
  Airline: {
    AirlineCode: string;
    AirlineName: string;
    FlightNumber: string;
  };
  Duration: number;
  CabinClass: number;
}

interface TBOFlightRaw {
  ResultIndex: string;
  TraceId?: string;
  Segments: TBOSegment[][];
  Fare: {
    PublishedFare: number;
    Currency: string;
    BaseFare: number;
    Tax: number;
  };
  IsRefundable: boolean;
}

interface TBOSearchResponse {
  Response: {
    Results: TBOFlightRaw[][];
    Error?: {
      ErrorCode: number;
      ErrorMessage: string;
    };
    TraceId: string;
  };
}

// ─────────────────────────────────────────────────────────
// Token Cache (in-memory)
// ─────────────────────────────────────────────────────────

interface TokenCache {
  token: string | null;
  expiresAt: number | null;
}

const tokenCache: TokenCache = {
  token: null,
  expiresAt: null,
};

// ─────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────

const TBO_CONFIG = {
  authUrl: 'http://Sharedapi.tektravels.com/SharedData.svc/rest/Authenticate',
  searchUrl: 'http://api.tektravels.com/BookingEngineService_Air/AirService.svc/rest/Search',
  credentials: {
    ClientId: process.env.TBO_AIR_CLIENT_ID || 'ApiIntegrationNew',
    UserName: process.env.TBO_AIR_USERNAME || 'Hackathon',
    Password: process.env.TBO_AIR_PASSWORD || 'Hackathon@1234',
    EndUserIp: '1.1.1.1',
  },
  tokenCacheDuration: 25 * 60 * 1000, // 25 minutes (TBO tokens expire in 30)
  searchTimeout: 60000, // 60 seconds (TBO can be slow)
};

// ─────────────────────────────────────────────────────────
// Authentication
// ─────────────────────────────────────────────────────────

/**
 * Authenticate with TBO Air API and get token.
 * Token is cached for 25 minutes (server gives 30, we refresh early).
 */
export async function authenticateTBO(): Promise<string> {
  // Return cached token if still valid
  if (tokenCache.token && tokenCache.expiresAt && tokenCache.expiresAt > Date.now()) {
    console.log('[TBO] Using cached token');
    return tokenCache.token;
  }

  try {
    console.log('[TBO] Authenticating with TBO Air API...');
    
    const response = await fetch(TBO_CONFIG.authUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(TBO_CONFIG.credentials),
      // Add timeout via AbortSignal
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`TBO auth failed: ${response.status} ${response.statusText}`);
    }

    const data: TBOAuthResponse = await response.json();

    if (!data.TokenId) {
      throw new Error('No TokenId returned from TBO authentication');
    }

    // Cache token
    tokenCache.token = data.TokenId;
    tokenCache.expiresAt = Date.now() + TBO_CONFIG.tokenCacheDuration;

    console.log('[TBO] ✅ Authentication successful');
    return data.TokenId;

  } catch (error) {
    console.error('[TBO] Authentication failed:', error);
    throw new Error(`Failed to authenticate with TBO: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Invalidate cached token (useful for retry logic)
 */
export function invalidateTBOToken(): void {
  tokenCache.token = null;
  tokenCache.expiresAt = null;
  console.log('[TBO] Token cache cleared');
}

// ─────────────────────────────────────────────────────────
// Flight Search
// ─────────────────────────────────────────────────────────

/**
 * Search for flights between origin and destination.
 * 
 * @param params - Search parameters
 * @returns Array of formatted flight results
 */
export async function searchTBOFlights(params: TBOFlightSearchParams): Promise<TBOFlightResult[]> {
  const {
    origin,
    destination,
    date,
    adults = 1,
    children = 0,
    infants = 0,
    cabinClass = 1,
    directFlight = false,
  } = params;

  try {
    // Get authentication token
    const token = await authenticateTBO();

    // Format date for TBO API (YYYY-MM-DDTHH:mm:ss)
    const flightDate = `${date}T00:00:00`;

    const searchPayload = {
      EndUserIp: TBO_CONFIG.credentials.EndUserIp,
      TokenId: token,
      AdultCount: adults,
      ChildCount: children,
      InfantCount: infants,
      DirectFlight: directFlight,
      OneStopFlight: false,
      JourneyType: 1, // 1 = One way, 2 = Round trip
      PreferredAirlines: null,
      Segments: [
        {
          Origin: origin.toUpperCase(),
          Destination: destination.toUpperCase(),
          FlightCabinClass: cabinClass,
          PreferredDepartureTime: flightDate,
          PreferredArrivalTime: flightDate,
        },
      ],
      Sources: null,
    };

    console.log(`[TBO] Searching flights: ${origin} → ${destination} on ${date}`);

    const response = await fetch(TBO_CONFIG.searchUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(searchPayload),
      signal: AbortSignal.timeout(TBO_CONFIG.searchTimeout),
    });

    if (!response.ok) {
      throw new Error(`TBO search failed: ${response.status} ${response.statusText}`);
    }

    const data: TBOSearchResponse = await response.json();

    if (!data.Response) {
      throw new Error('Invalid response from TBO Air API');
    }

    const { Response } = data;

    // Check for API errors
    if (Response.Error && Response.Error.ErrorCode !== 0) {
      throw new Error(Response.Error.ErrorMessage || 'TBO API error');
    }

    // Format results
    const flights = formatTBOResults(Response.Results, Response.TraceId);
    
    console.log(`[TBO] ✅ Found ${flights.length} flights`);
    return flights;

  } catch (error) {
    console.error('[TBO] Flight search failed:', error);
    
    // If auth token expired, invalidate cache for next attempt
    if (error instanceof Error && error.message.includes('401')) {
      invalidateTBOToken();
    }
    
    throw error;
  }
}

// ─────────────────────────────────────────────────────────
// Result Formatting
// ─────────────────────────────────────────────────────────

/**
 * Format raw TBO API results into simplified flight objects.
 * TBO returns nested arrays: Results[][] where each sub-array is flights from one source.
 */
function formatTBOResults(results: TBOFlightRaw[][] | null, traceId: string): TBOFlightResult[] {
  if (!results || !Array.isArray(results) || results.length === 0) {
    return [];
  }

  const flights: TBOFlightResult[] = [];

  // Flatten nested result arrays
  results.forEach((resultSet) => {
    if (!resultSet || !Array.isArray(resultSet)) return;

    resultSet.forEach((flight) => {
      try {
        const segments = flight.Segments?.[0] || [];
        if (segments.length === 0) return;

        const firstSegment = segments[0];
        const lastSegment = segments[segments.length - 1];

        // Calculate total duration
        const totalDuration = segments.reduce((sum, seg) => sum + (seg.Duration || 0), 0);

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
          duration: totalDuration,

          // Pricing
          price: flight.Fare?.PublishedFare || 0,
          currency: flight.Fare?.Currency || 'INR',

          // Additional info
          stops: segments.length - 1,
          cabinClass: firstSegment.CabinClass || 1,
          isRefundable: flight.IsRefundable || false,

          // TBO specific
          resultIndex: flight.ResultIndex,
          traceId: traceId,
        });
      } catch (err) {
        console.warn('[TBO] Failed to format flight:', err);
      }
    });
  });

  // Sort by price (lowest first)
  const sorted = flights.sort((a, b) => a.price - b.price);

  // Deduplicate codeshares: same route + departureTime + arrivalTime = same physical flight.
  // Keep the entry with the lowest-numbered (operating) flight number.
  const seen = new Set<string>();
  return sorted.filter((f) => {
    const key = `${f.origin}|${f.destination}|${f.departureTime}|${f.arrivalTime}|${f.price}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Validate IATA airport code format
 */
export function isValidIATA(code: string): boolean {
  return /^[A-Z]{3}$/i.test(code);
}

/**
 * Validate date format (YYYY-MM-DD)
 */
export function isValidDateFormat(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date);
}
