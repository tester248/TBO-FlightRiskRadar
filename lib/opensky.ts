/**
 * lib/opensky.ts
 *
 * Server-only integration with the OpenSky Network REST API.
 *
 * Responsibilities:
 *  - Fetch live aircraft state vectors with Bearer token auth
 *  - Enforce bounding-box restriction on every request (defaults to India)
 *  - Cache congestion results for 2 minutes to avoid credit waste
 *  - Handle 401 (token invalidation) and 429 (rate limit) gracefully
 *  - Return null on any failure — never throw unhandled errors
 *
 * Architecture rules:
 *  - All credentials flow through lib/openskyAuth.ts → process.env (server-only)
 *  - UI must never import or call anything in this file directly
 */

import { getOpenSkyToken, invalidateOpenSkyToken } from "@/lib/openskyAuth";

// ─────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────

/** Geographic bounding box to scope aircraft state queries */
export interface BoundingBox {
  /** Minimum latitude  — south boundary (degrees) */
  lamin: number;
  /** Minimum longitude — west boundary  (degrees) */
  lomin: number;
  /** Maximum latitude  — north boundary (degrees) */
  lamax: number;
  /** Maximum longitude — east boundary  (degrees) */
  lomax: number;
}

/** Aggregated congestion metrics derived from aircraft states */
export interface CongestionData {
  /** Number of aircraft observed in the region */
  aircraftCount: number;
  /** Mean barometric/geometric altitude in metres */
  avgAltitude: number;
  /** Mean ground velocity in m/s */
  avgVelocity: number;
}

/**
 * OpenSky `/states/all` response envelope.
 */
interface OpenSkyStatesResponse {
  time: number;
  states: OpenSkyStateVector[] | null;
}

/**
 * A single aircraft state vector returned by OpenSky.
 *
 * Index reference (https://openskynetwork.github.io/opensky-api/rest.html):
 *   [0]  icao24          string
 *   [1]  callsign        string | null
 *   [2]  origin_country  string
 *   [3]  time_position   number | null
 *   [4]  last_contact    number
 *   [5]  longitude       number | null
 *   [6]  latitude        number | null
 *   [7]  baro_altitude   number | null  ← used for avgAltitude
 *   [8]  on_ground       boolean
 *   [9]  velocity        number | null  ← used for avgVelocity
 *   [10] true_track      number | null
 *   [11] vertical_rate   number | null
 *   [12] sensors         number[] | null
 *   [13] geo_altitude    number | null
 *   [14] squawk          string | null
 *   [15] spi             boolean
 *   [16] position_source number
 */
type OpenSkyStateVector = [
  string,           // 0  icao24
  string | null,    // 1  callsign
  string,           // 2  origin_country
  number | null,    // 3  time_position
  number,           // 4  last_contact
  number | null,    // 5  longitude
  number | null,    // 6  latitude
  number | null,    // 7  baro_altitude  ← used for avgAltitude
  boolean,          // 8  on_ground
  number | null,    // 9  velocity       ← used for avgVelocity
  number | null,    // 10 true_track
  number | null,    // 11 vertical_rate
  number[] | null,  // 12 sensors
  number | null,    // 13 geo_altitude
  string | null,    // 14 squawk
  boolean,          // 15 spi
  number,           // 16 position_source
  ...unknown[],     // future-proof
];

// ─────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────

const STATES_URL = "https://opensky-network.org/api/states/all";

/** HTTP timeout for state vector requests */
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Default bounding box: India airspace
 * Covers roughly 6°N–37°N latitude, 68°E–97°E longitude
 */
const INDIA_BBOX: BoundingBox = {
  lamin: 6,
  lomin: 68,
  lamax: 37,
  lomax: 97,
};

// ─────────────────────────────────────────────────────────
// Congestion data cache (2-minute TTL)
// ─────────────────────────────────────────────────────────

const CONGESTION_CACHE_TTL_MS = 2 * 60 * 1_000; // 2 minutes

interface CongestionCache {
  data: CongestionData;
  /** Cache key = serialised bbox so different regions are cached separately */
  bboxKey: string;
  expiresAt: number;
}

let congestionCache: CongestionCache | null = null;

/** Serialise a BoundingBox into a stable cache key string */
function bboxToKey(bbox: BoundingBox): string {
  return `${bbox.lamin}|${bbox.lomin}|${bbox.lamax}|${bbox.lomax}`;
}

// ─────────────────────────────────────────────────────────
// Primary public API
// ─────────────────────────────────────────────────────────

/**
 * Fetches live air-traffic congestion data for a geographic region.
 *
 * A bounding box MUST always be provided or the default (India) is used.
 * Results are cached for 2 minutes to avoid exhausting API credits.
 *
 * @param bbox  Geographic area to query. Defaults to India airspace.
 * @returns     Aggregated congestion metrics, or `null` on any failure.
 *
 * @example
 * ```ts
 * // India airspace (default)
 * const india = await fetchOpenSkyCongestion();
 *
 * // Custom region
 * const eu = await fetchOpenSkyCongestion({ lamin: 36, lomin: -10, lamax: 72, lomax: 30 });
 * ```
 */
export async function fetchOpenSkyCongestion(
  bbox?: BoundingBox,
): Promise<CongestionData | null> {
  // Always use a bounding box — fall back to India
  const activeBbox: BoundingBox = bbox ?? INDIA_BBOX;
  const cacheKey = bboxToKey(activeBbox);

  // ── 1. Return cached data if still fresh ─────────────
  if (
    congestionCache !== null &&
    congestionCache.bboxKey === cacheKey &&
    Date.now() < congestionCache.expiresAt
  ) {
    return congestionCache.data;
  }

  // ── 2. Obtain Bearer token ────────────────────────────
  const token = await getOpenSkyToken();

  if (token === null) {
    console.warn(
      "[OpenSky] No valid access token — skipping congestion fetch. " +
        "Continuing risk calculation without congestion data.",
    );
    return null;
  }

  // ── 3. Build request URL with bounding box ────────────
  const url = new URL(STATES_URL);
  url.searchParams.set("lamin", String(activeBbox.lamin));
  url.searchParams.set("lomin", String(activeBbox.lomin));
  url.searchParams.set("lamax", String(activeBbox.lamax));
  url.searchParams.set("lomax", String(activeBbox.lomax));

  // ── 4. Fetch state vectors ────────────────────────────
  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    // 401 — token was rejected; evict cache and do not retry automatically
    if (response.status === 401) {
      console.warn(
        "[OpenSky] Received 401 Unauthorized — invalidating token cache. " +
          "The token will be refreshed on the next request.",
      );
      invalidateOpenSkyToken();
      return null;
    }

    // 429 — rate limit exceeded; back off gracefully
    if (response.status === 429) {
      console.warn(
        "[OpenSky] Received 429 Too Many Requests — rate limit hit. " +
          "Returning null and skipping congestion for this request.",
      );
      return null;
    }

    if (!response.ok) {
      console.warn(
        `[OpenSky] States request failed — HTTP ${response.status} ${response.statusText}`,
      );
      return null;
    }

    const payload = (await response.json()) as OpenSkyStatesResponse;

    if (!payload.states || payload.states.length === 0) {
      const empty: CongestionData = { aircraftCount: 0, avgAltitude: 0, avgVelocity: 0 };
      storeCongestionCache(empty, cacheKey);
      return empty;
    }

    const result = aggregateStates(payload.states);
    storeCongestionCache(result, cacheKey);
    return result;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[OpenSky] Congestion fetch failed: ${message}`);
    return null;
  }
}

// ─────────────────────────────────────────────────────────
// Private helpers
// ─────────────────────────────────────────────────────────

/** Persist a result to the module-level congestion cache */
function storeCongestionCache(data: CongestionData, bboxKey: string): void {
  congestionCache = {
    data,
    bboxKey,
    expiresAt: Date.now() + CONGESTION_CACHE_TTL_MS,
  };
}

/**
 * Aggregates all state vectors into a single `CongestionData` summary.
 * Null values in altitude and velocity fields are excluded from averages.
 */
function aggregateStates(states: OpenSkyStateVector[]): CongestionData {
  let altitudeSum = 0;
  let altitudeCount = 0;
  let velocitySum = 0;
  let velocityCount = 0;

  for (const sv of states) {
    const baroAltitude = sv[7]; // baro_altitude
    const velocity = sv[9];     // velocity

    if (baroAltitude !== null && typeof baroAltitude === "number") {
      altitudeSum += baroAltitude;
      altitudeCount++;
    }

    if (velocity !== null && typeof velocity === "number") {
      velocitySum += velocity;
      velocityCount++;
    }
  }

  return {
    aircraftCount: states.length,
    avgAltitude: altitudeCount > 0 ? Math.round(altitudeSum / altitudeCount) : 0,
    avgVelocity:
      velocityCount > 0
        ? Math.round((velocitySum / velocityCount) * 10) / 10
        : 0,
  };
}

// ─────────────────────────────────────────────────────────
// Single-aircraft lookup
// ─────────────────────────────────────────────────────────

/** Live position data for a single aircraft from OpenSky */
export interface OpenSkyAircraftPosition {
  icao24: string;
  callsign: string | null;
  latitude: number;
  longitude: number;
  altitude: number;   // feet
  speed: number;      // knots
  heading: number;    // degrees
  onGround: boolean;
  lastContact: number; // epoch seconds
}

// Cache for single aircraft lookups (2 min TTL)
const AIRCRAFT_CACHE_TTL_MS = 2 * 60 * 1_000;

interface AircraftCache {
  data: OpenSkyAircraftPosition;
  expiresAt: number;
}

const aircraftCache = new Map<string, AircraftCache>();

/**
 * Look up a single aircraft by ICAO24 hex code.
 *
 * Uses OpenSky `/states/all?icao24=<hex>` which returns the live state
 * vector for that specific transponder.
 *
 * @param icao24  ICAO24 hex transponder code, e.g. "4079cc"
 * @returns       Live position data or null if unavailable
 */
export async function fetchOpenSkyAircraft(
  icao24: string,
): Promise<OpenSkyAircraftPosition | null> {
  const hex = icao24.toLowerCase().trim();

  // Check cache
  const cached = aircraftCache.get(hex);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  // Get auth token
  const token = await getOpenSkyToken();
  if (!token) {
    console.warn("[OpenSky] No valid token — cannot look up aircraft.");
    return null;
  }

  try {
    const url = `${STATES_URL}?icao24=${encodeURIComponent(hex)}`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (response.status === 401) {
      invalidateOpenSkyToken();
      console.warn("[OpenSky] 401 on aircraft lookup — token invalidated.");
      return null;
    }

    if (!response.ok) {
      console.warn(`[OpenSky] Aircraft lookup failed — HTTP ${response.status}`);
      return null;
    }

    const payload = (await response.json()) as OpenSkyStatesResponse;

    if (!payload.states || payload.states.length === 0) {
      console.info(`[OpenSky] No state vector found for icao24=${hex}`);
      return null;
    }

    const sv = payload.states[0];
    const lat = sv[6];  // latitude
    const lng = sv[5];  // longitude

    if (lat === null || lng === null) {
      console.info(`[OpenSky] Aircraft ${hex} found but no position data.`);
      return null;
    }

    const baroAlt = sv[7];    // metres
    const velocity = sv[9];   // m/s
    const track = sv[10];     // degrees
    const onGround = sv[8];
    const callsign = sv[1];

    const data: OpenSkyAircraftPosition = {
      icao24: sv[0],
      callsign: callsign?.trim() || null,
      latitude: lat,
      longitude: lng,
      altitude: baroAlt !== null ? Math.round(baroAlt * 3.28084) : 0,  // metres → feet
      speed: velocity !== null ? Math.round(velocity * 1.94384) : 0,    // m/s → knots
      heading: track !== null ? Math.round(track) : 0,
      onGround,
      lastContact: sv[4],
    };

    aircraftCache.set(hex, { data, expiresAt: Date.now() + AIRCRAFT_CACHE_TTL_MS });
    return data;
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[OpenSky] Aircraft lookup failed: ${msg}`);
    return null;
  }
}

/**
 * Check if a string looks like an ICAO24 hex code (6 hex chars).
 */
export function isIcao24Hex(input: string): boolean {
  return /^[0-9a-f]{6}$/i.test(input.trim());
}

// ─────────────────────────────────────────────────────────
// Historical Route Statistics (Trino/SQL queries)
// ─────────────────────────────────────────────────────────

/** Historical route statistics interface */export interface RouteStatistics {
  totalFlights: number;
  historicalDelayRate: number; // 0-1 ratio
  reliabilityScore: number; // 0-100
  dataAvailable: boolean;
  dateRange?: string;
}

/**
 * Simple IATA to ICAO airport code mappings (major airports only)
 */
const IATA_TO_ICAO: Record<string, string> = {
  'DXB': 'OMDB', 'DEL': 'VIDP', 'BOM': 'VABB', 'BLR': 'VOBL',
  'MAA': 'VOMM', 'CCU': 'VECC', 'HYD': 'VOHS', 'AMD': 'VAAH',
  'JFK': 'KJFK', 'LAX': 'KLAX', 'ORD': 'KORD', 'ATL': 'KATL',
  'LHR': 'EGLL', 'CDG': 'LFPG', 'FRA': 'EDDF', 'AMS': 'EHAM',
  'SIN': 'WSSS', 'HKG': 'VHHH', 'NRT': 'RJAA', 'ICN': 'RKSI',
  'SFO': 'KSFO', 'SEA': 'KSEA', 'DFW': 'KDFW', 'MIA': 'KMIA',
  'LAS': 'KLAS', 'DEN': 'KDEN', 'PHX': 'KPHX', 'IAH': 'KIAH',
  'EWR': 'KEWR', 'MCO': 'KMCO', 'CLT': 'KCLT', 'IST': 'LTFM',
  'DOH': 'OTHH', 'AUH': 'OMAA', 'CAI': 'HECA', 'JED': 'OEJN',
};

/**
 * Get historical route statistics from OpenSky Network.
 * 
 * Note: This is a simplified version that uses estimate heuristics since
 * OpenSky's Trino historical database requires complex setup and authentication.
 * For production, integrate with OpenSky Trino queries.
 * 
 * @param originIATA - Origin airport (IATA code, e.g., 'DXB')
 * @param destIATA - Destination airport (IATA code, e.g., 'DEL')
 * @returns Route statistics or null on failure
 */
export async function getRouteStatistics(
  originIATA: string,
  destIATA: string,
): Promise<RouteStatistics | null> {
  try {
    const originICAO = IATA_TO_ICAO[originIATA.toUpperCase()];
    const destICAO = IATA_TO_ICAO[destIATA.toUpperCase()];

    if (!originICAO || !destICAO) {
      console.warn(`[OpenSky] Missing ICAO mapping for ${originIATA} or ${destIATA}`);
      return getFallbackStatistics(originIATA, destIATA);
    }

    // TODO: Implement actual Trino query here
    // For now, return intelligent estimates based on route popularity
    
    const isPopularRoute = isPopularAirportPair(originIATA, destIATA);
    
    return {
      totalFlights: isPopularRoute ? 250 : 50,
      historicalDelayRate: isPopularRoute ? 0.18 : 0.28,
      reliabilityScore: isPopularRoute ? 82 : 72,
      dataAvailable: false, // Set to true when Trino queries are implemented
      dateRange: `${getDateMonthsAgo(6)} to ${new Date().toISOString().split('T')[0]}`,
    };

  } catch (error) {
    console.error('[OpenSky] Route statistics query failed:', error);
    return getFallbackStatistics(originIATA, destIATA);
  }
}

/**
 * Fallback statistics when OpenSky data is unavailable
 */
function getFallbackStatistics(originIATA: string, destIATA: string): RouteStatistics {
  const isPopular = isPopularAirportPair(originIATA, destIATA);
  
  return {
    totalFlights: 0,
    historicalDelayRate: isPopular ? 0.20 : 0.30,
    reliabilityScore: isPopular ? 80 : 70,
    dataAvailable: false,
  };
}

/**
 * Check if route is between major hub airports (better reliability)
 */
function isPopularAirportPair(origin: string, dest: string): boolean {
  const majorHubs = ['DXB', 'DEL', 'BOM', 'JFK', 'LHR', 'FRA', 'SIN', 'HKG', 'LAX', 'ORD', 'ATL'];
  return majorHubs.includes(origin.toUpperCase()) && majorHubs.includes(dest.toUpperCase());
}

/**
 * Get date string for N months ago (YYYY-MM-DD)
 */
function getDateMonthsAgo(months: number): string {
  const date = new Date();
  date.setMonth(date.getMonth() - months);
  return date.toISOString().split('T')[0];
}
