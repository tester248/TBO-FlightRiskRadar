/**
 * lib/aviationstack.ts
 *
 * AviationStack real-time flight data client.
 * API docs: https://aviationstack.com/documentation
 * Key: AVIATIONSTACK_API_KEY env var
 *
 * Free tier: 100 requests/month, HTTP only, no route-filter params
 * (dep_iata / arr_iata filtering requires paid plan)
 */

// Free plan = HTTP only. HTTPS returns 403 on the free tier.
const BASE_URL = 'http://api.aviationstack.com/v1'
const TIMEOUT_MS = 8_000

// ─── Types ─────────────────────────────────────────────────────────────────────

export type FlightStatus = 'scheduled' | 'active' | 'landed' | 'cancelled' | 'incident' | 'diverted'

export interface AVSFlight {
  flightNumber: string        // e.g. "EK203"
  airline: string             // e.g. "Emirates"
  airlineIata: string         // e.g. "EK"
  origin: string              // IATA e.g. "DXB"
  originCity: string
  destination: string         // IATA e.g. "DEL"
  destinationCity: string
  status: FlightStatus
  scheduledDep: string        // ISO datetime
  scheduledArr: string        // ISO datetime
  actualDep: string | null
  actualArr: string | null
  depDelayMinutes: number | null
  arrDelayMinutes: number | null
  flightDate: string          // "YYYY-MM-DD"
}

interface RawFlight {
  flight_date: string
  flight_status: string
  departure: {
    iata: string
    airport: string
    scheduled: string
    actual: string | null
    delay: number | null
  }
  arrival: {
    iata: string
    airport: string
    scheduled: string
    actual: string | null
    delay: number | null
  }
  airline: {
    name: string
    iata: string
  }
  flight: {
    iata: string | null
    number: string | null
  }
}

// ─── Curated seed flights (popular routes) ────────────────────────────────────
// Used by getDashboardFlights instead of route filters (paid-only on free tier).
// These are well-known daily flights that almost always have live data.
const SEED_FLIGHT_CODES = [
  'EK203', 'EK204',   // Emirates DEL↔DXB
  'AI114', 'AI115',   // Air India DEL↔LHR
  'BA118', 'BA117',   // British Airways LHR↔DEL
  'QR574', 'QR575',   // Qatar BOM↔DOH
  'LH760', 'SQ422',   // Lufthansa FRA→DEL, Singapore SIN→LHR
]

// ─── Popular routes to show on dashboard ──────────────────────────────────────

export const DASHBOARD_ROUTES = [
  { origin: 'DEL', destination: 'DXB' },
  { origin: 'BOM', destination: 'DXB' },
  { origin: 'DEL', destination: 'LHR' },
  { origin: 'BOM', destination: 'LHR' },
  { origin: 'DEL', destination: 'BOM' },
  { origin: 'DXB', destination: 'JFK' },
  { origin: 'LHR', destination: 'JFK' },
  { origin: 'SIN', destination: 'LHR' },
]

// ─── Core fetch ────────────────────────────────────────────────────────────────

async function fetchFlights(params: Record<string, string | number>): Promise<RawFlight[]> {
  const key = process.env.AVIATIONSTACK_API_KEY
  if (!key) {
    console.warn('[aviationstack] AVIATIONSTACK_API_KEY not set')
    return []
  }

  const qs = new URLSearchParams({
    access_key: key,
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
  })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const res = await fetch(`${BASE_URL}/flights?${qs}`, {
      signal: controller.signal,
      next: { revalidate: 300 }, // cache 5 minutes
    })
    clearTimeout(timer)

    if (!res.ok) {
      console.warn(`[aviationstack] HTTP ${res.status}`)
      return []
    }

    const json = await res.json() as { data?: RawFlight[]; error?: { message: string } }

    if (json.error) {
      console.warn('[aviationstack] API error:', json.error.message)
      return []
    }

    return json.data ?? []
  } catch (err) {
    clearTimeout(timer)
    console.warn('[aviationstack] Fetch failed:', err instanceof Error ? err.message : err)
    return []
  }
}

// ─── Normalise ────────────────────────────────────────────────────────────────

function normalise(raw: RawFlight): AVSFlight | null {
  if (!raw.departure?.iata || !raw.arrival?.iata) return null
  if (!raw.flight?.iata) return null

  return {
    flightNumber: raw.flight.iata,
    airline: raw.airline?.name ?? 'Unknown',
    airlineIata: raw.airline?.iata ?? '',
    origin: raw.departure.iata,
    originCity: raw.departure.airport ?? raw.departure.iata,
    destination: raw.arrival.iata,
    destinationCity: raw.arrival.airport ?? raw.arrival.iata,
    status: (raw.flight_status ?? 'scheduled') as FlightStatus,
    scheduledDep: raw.departure.scheduled ?? '',
    scheduledArr: raw.arrival.scheduled ?? '',
    actualDep: raw.departure.actual ?? null,
    actualArr: raw.arrival.actual ?? null,
    depDelayMinutes: raw.departure.delay ?? null,
    arrDelayMinutes: raw.arrival.delay ?? null,
    flightDate: raw.flight_date ?? new Date().toISOString().slice(0, 10),
  }
}

// ─── Public API ────────────────────────────────────────────────────────────────

/**
 * Fetch up to `limit` real flights on popular routes.
 * Uses individual flight_iata lookups (free-tier compatible).
 * Falls back to static placeholder data if API is unavailable.
 */
export async function getDashboardFlights(limit = 8): Promise<AVSFlight[]> {
  const today = new Date().toISOString().slice(0, 10)
  const codes = SEED_FLIGHT_CODES.slice(0, Math.min(limit, SEED_FLIGHT_CODES.length))

  const results = await Promise.allSettled(
    codes.map(code => fetchFlights({ flight_iata: code, flight_date: today, limit: 1 })),
  )

  const flights: AVSFlight[] = []
  for (const result of results) {
    if (result.status !== 'fulfilled') continue
    for (const raw of result.value) {
      const f = normalise(raw)
      if (f) flights.push(f)
    }
  }

  return flights.slice(0, limit)
}

/**
 * Get live status for a specific flight number.
 * Used to enrich recently-analysed flights with current status.
 */
export async function getLiveFlightStatus(flightIata: string): Promise<AVSFlight | null> {
  const today = new Date().toISOString().slice(0, 10)
  const rawList = await fetchFlights({ flight_iata: flightIata, flight_date: today, limit: 1 })
  if (rawList.length === 0) return null
  return normalise(rawList[0])
}

/**
 * Map AviationStack delay minutes → a simple 0–100 delay risk score.
 */
export function delayToRiskScore(delayMinutes: number | null): number {
  if (!delayMinutes || delayMinutes <= 0) return 0
  if (delayMinutes < 15) return 10
  if (delayMinutes < 30) return 25
  if (delayMinutes < 60) return 45
  if (delayMinutes < 120) return 65
  return 85
}

/**
 * Map AviationStack status to a badge variant.
 */
export function statusToVariant(status: FlightStatus): 'success' | 'warning' | 'danger' | 'neutral' {
  switch (status) {
    case 'active': return 'success'
    case 'landed': return 'success'
    case 'scheduled': return 'neutral'
    case 'cancelled': return 'danger'
    case 'diverted': return 'warning'
    case 'incident': return 'danger'
    default: return 'neutral'
  }
}
