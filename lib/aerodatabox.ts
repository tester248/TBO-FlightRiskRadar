/**
 * lib/aerodatabox.ts
 *
 * AeroDataBox API client for real-time airport delay data
 * 
 * API: https://rapidapi.com/aedbx-aedbx/api/aerodatabox
 * Free tier: 500 requests/month
 * Response time: <500ms
 */

// ─── Types ──────────────────────────────────────────────────────────────────

interface AirportDelay {
  iata: string
  arrivals: {
    delayed: number
    averageDelayMinutes: number
  }
  departures: {
    delayed: number
    averageDelayMinutes: number
  }
}

interface AirportDelaysResponse {
  delays: AirportDelay[]
  lastUpdated: string
}

// ─── Configuration ──────────────────────────────────────────────────────────

const RAPIDAPI_HOST = 'aerodatabox.p.rapidapi.com'
const API_BASE = `https://${RAPIDAPI_HOST}`
const REQUEST_TIMEOUT_MS = 5000

// ─── API Client ─────────────────────────────────────────────────────────────

/**
 * Check if AeroDataBox API is configured
 */
export function isAeroDataBoxAvailable(): boolean {
  return Boolean(process.env.RAPIDAPI_KEY)
}

/**
 * Get real-time delay information for airports
 * 
 * @param airports - Array of IATA airport codes (e.g., ['DXB', 'DEL'])
 * @returns Delay information for each airport, or null on failure
 */
export async function getAirportDelays(
  airports: string[]
): Promise<AirportDelaysResponse | null> {
  const apiKey = process.env.RAPIDAPI_KEY

  if (!apiKey) {
    console.warn('[AeroDataBox] RAPIDAPI_KEY not configured - skipping live delay check')
    return null
  }

  try {
    const response = await fetch(`${API_BASE}/airports/delays`, {
      method: 'GET',
      headers: {
        'x-rapidapi-host': RAPIDAPI_HOST,
        'x-rapidapi-key': apiKey,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })

    if (!response.ok) {
      console.warn(`[AeroDataBox] API returned ${response.status}: ${response.statusText}`)
      return null
    }

    const data = await response.json()

    // Filter for requested airports
    const filteredDelays = data.filter((airport: any) =>
      airports.includes(airport.iata)
    )

    return {
      delays: filteredDelays.map((airport: any) => ({
        iata: airport.iata,
        arrivals: {
          delayed: airport.arrivals?.delayed || 0,
          averageDelayMinutes: airport.arrivals?.averageDelayMinutes || 0,
        },
        departures: {
          delayed: airport.departures?.delayed || 0,
          averageDelayMinutes: airport.departures?.averageDelayMinutes || 0,
        },
      })),
      lastUpdated: new Date().toISOString(),
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.warn(`[AeroDataBox] Failed to fetch airport delays: ${message}`)
    return null
  }
}

/**
 * Calculate live delay risk score (0-100) based on current airport delays
 * 
 * @param originIATA - Origin airport code
 * @param destIATA - Destination airport code
 * @returns Risk score from 0-100, or null if data unavailable
 */
export async function calculateLiveDelayRisk(
  originIATA: string,
  destIATA: string
): Promise<number | null> {
  const delayData = await getAirportDelays([originIATA, destIATA])

  if (!delayData || delayData.delays.length === 0) {
    return null
  }

  const originDelay = delayData.delays.find((d) => d.iata === originIATA)
  const destDelay = delayData.delays.find((d) => d.iata === destIATA)

  // Calculate risk based on departure delays at origin + arrival delays at destination
  const originAvgDelay = originDelay?.departures.averageDelayMinutes || 0
  const destAvgDelay = destDelay?.arrivals.averageDelayMinutes || 0

  // Risk score calculation:
  // 0-5 min: Low risk (0-20)
  // 5-15 min: Medium risk (20-50)
  // 15-30 min: High risk (50-80)
  // 30+ min: Critical risk (80-100)
  
  const combinedDelay = Math.max(originAvgDelay, destAvgDelay)
  
  let riskScore = 0
  if (combinedDelay <= 5) {
    riskScore = (combinedDelay / 5) * 20
  } else if (combinedDelay <= 15) {
    riskScore = 20 + ((combinedDelay - 5) / 10) * 30
  } else if (combinedDelay <= 30) {
    riskScore = 50 + ((combinedDelay - 15) / 15) * 30
  } else {
    riskScore = 80 + Math.min((combinedDelay - 30) / 30, 1) * 20
  }

  return Math.min(Math.round(riskScore), 100)
}

// ─── Helper Functions ───────────────────────────────────────────────────────

/**
 * Get human-readable delay status
 */
export function getDelayStatus(avgDelayMinutes: number): string {
  if (avgDelayMinutes === 0) return 'On time'
  if (avgDelayMinutes < 5) return 'Minor delays'
  if (avgDelayMinutes < 15) return 'Moderate delays'
  if (avgDelayMinutes < 30) return 'Significant delays'
  return 'Major delays'
}
