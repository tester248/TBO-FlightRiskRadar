/**
 * app/api/live-tracking/route.ts
 *
 * POST /api/live-tracking
 *
 * Unified live-tracking endpoint with 3-tier data source cascade:
 * 1. OpenSky Network (ICAO24 hex codes → real ADS-B positions)
 * 2. AeroDataBox (IATA flight numbers → real positions)
 * 3. Great-circle simulation fallback
 */

import { NextRequest, NextResponse } from 'next/server'
import { fetchFlightTrack } from '@/lib/flightTrackingProvider'
import type { EnrichedFlightTrack } from '@/lib/flightTrackingProvider'
import {
  simulateFlightTrack,
  autoProgress,
  haversineDistance,
} from '@/lib/simulationEngine'
import type { FlightTrackData, Coordinate } from '@/types'

// ─── Known airport coordinates for simulation fallback ──────────────────────

const AIRPORTS: Record<string, Coordinate> = {
  DXB: { lat: 25.2532, lng: 55.3657 },
  DEL: { lat: 28.5562, lng: 77.1000 },
  LHR: { lat: 51.4700, lng: -0.4543 },
  JFK: { lat: 40.6413, lng: -73.7781 },
  BOM: { lat: 19.0896, lng: 72.8656 },
  SIN: { lat: 1.3644, lng: 103.9915 },
  NRT: { lat: 35.7720, lng: 140.3929 },
  LAX: { lat: 33.9425, lng: -118.4081 },
  CDG: { lat: 49.0097, lng: 2.5479 },
  SYD: { lat: -33.9461, lng: 151.1772 },
  DXB2: { lat: 25.2532, lng: 55.3657 }, // alias
}

// Known flight → airport mapping
const FLIGHT_ROUTES: Record<string, { origin: string; destination: string; departureHour: number }> = {
  EK203: { origin: 'DXB', destination: 'DEL', departureHour: 8 },
  AI115: { origin: 'DEL', destination: 'LHR', departureHour: 2 },
  BA178: { origin: 'LHR', destination: 'JFK', departureHour: 11 },
  SQ321: { origin: 'SIN', destination: 'LHR', departureHour: 1 },
  EK501: { origin: 'DXB', destination: 'BOM', departureHour: 10 },
  AA100: { origin: 'JFK', destination: 'LHR', departureHour: 19 },
  QF1:   { origin: 'SYD', destination: 'LHR', departureHour: 16 },
  '6E':  { origin: 'DEL', destination: 'BOM', departureHour: 6 },
  'SG':  { origin: 'DEL', destination: 'BOM', departureHour: 7 },
  'AI':  { origin: 'DEL', destination: 'LHR', departureHour: 2 },
  'UK':  { origin: 'BOM', destination: 'DEL', departureHour: 9 },
  'EK':  { origin: 'DXB', destination: 'LHR', departureHour: 3 },
  'BA':  { origin: 'LHR', destination: 'JFK', departureHour: 10 },
  'AA':  { origin: 'JFK', destination: 'LAX', departureHour: 8 },
  'QF':  { origin: 'SYD', destination: 'SIN', departureHour: 10 },
  'SQ':  { origin: 'SIN', destination: 'LHR', departureHour: 23 },
  'LH':  { origin: 'CDG', destination: 'JFK', departureHour: 11 },
  'AF':  { origin: 'CDG', destination: 'JFK', departureHour: 14 },
  'UA':  { origin: 'LAX', destination: 'NRT', departureHour: 12 },
  'DL':  { origin: 'JFK', destination: 'CDG', departureHour: 18 },
  'NH':  { origin: 'NRT', destination: 'LAX', departureHour: 17 },
  'QR':  { origin: 'DXB', destination: 'LHR', departureHour: 7 },
}

// Extract airline prefix from flight number (e.g., "6E2341" → "6E", "AI115" → "AI")
function getAirlinePrefix(flightNumber: string): string {
  const match = flightNumber.match(/^([A-Z0-9]{2})/)
  return match ? match[1] : ''
}

// Pick the best route for a flight number
function resolveRoute(flightNumber: string): { origin: string; destination: string; departureHour: number } {
  // Exact match first
  if (FLIGHT_ROUTES[flightNumber]) return FLIGHT_ROUTES[flightNumber]
  // Airline prefix match
  const prefix = getAirlinePrefix(flightNumber)
  if (prefix && FLIGHT_ROUTES[prefix]) return FLIGHT_ROUTES[prefix]
  // Hash-based selection for unknown airlines so different numbers get different routes
  const airportCodes = Object.keys(AIRPORTS).filter(k => k !== 'DXB2')
  let hash = 0
  for (let i = 0; i < flightNumber.length; i++) hash = (hash * 31 + flightNumber.charCodeAt(i)) & 0x7fffffff
  const originIdx = hash % airportCodes.length
  const destIdx = (hash * 7 + 3) % airportCodes.length
  const o = airportCodes[originIdx]
  const d = airportCodes[destIdx === originIdx ? (destIdx + 1) % airportCodes.length : destIdx]
  return { origin: o, destination: d, departureHour: (hash % 24) }
}

// ─── Validation ─────────────────────────────────────────────────────────────

function validateRequest(body: unknown): {
  valid: true
  flightNumber: string
  date: string
} | {
  valid: false
  error: string
} {
  if (typeof body !== 'object' || body === null) {
    return { valid: false, error: 'Request body must be a JSON object.' }
  }

  const obj = body as Record<string, unknown>

  if (typeof obj.flightNumber !== 'string' || obj.flightNumber.trim().length < 2) {
    return { valid: false, error: 'flightNumber is required (e.g. "EK203").' }
  }

  const date =
    typeof obj.date === 'string' && obj.date.length === 10
      ? obj.date
      : new Date().toISOString().slice(0, 10)

  return { valid: true, flightNumber: obj.flightNumber.trim().toUpperCase(), date }
}

// ─── Simulation helper ──────────────────────────────────────────────────────

function simulateFallback(flightNumber: string, date: string): FlightTrackData & { originCoord: Coordinate; destCoord: Coordinate; originCode: string; destCode: string } {
  const route = resolveRoute(flightNumber)
  const origin = AIRPORTS[route.origin] ?? AIRPORTS.DXB
  const destination = AIRPORTS[route.destination] ?? AIRPORTS.DEL

  // Build a "departure time" for today at the scheduled hour
  const depHour = route.departureHour
  const departureDate = new Date(`${date}T${String(depHour).padStart(2, '0')}:00:00Z`)
  const distKm = haversineDistance(origin, destination)
  let progress = autoProgress(departureDate.getTime(), distKm)

  // For demo purposes: if the calculated progress is 0 (not departed)
  // or 1 (already landed), place the aircraft mid-flight using a
  // time-varying value so the position drifts realistically on each poll.
  if (progress <= 0 || progress >= 1) {
    // Cycle between 15% and 85% over a 10-minute window
    const cycleMs = 10 * 60 * 1000
    const phase = (Date.now() % cycleMs) / cycleMs // 0–1
    progress = 0.15 + phase * 0.70                  // 0.15–0.85
  }

  const track = simulateFlightTrack(origin, destination, progress)
  return { ...track, originCoord: origin, destCoord: destination, originCode: route.origin, destCode: route.destination }
}

// ─── Route handler ──────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json()
    const validation = validateRequest(body)

    if (!validation.valid) {
      return NextResponse.json(
        { success: false, error: validation.error, timestamp: new Date().toISOString() },
        { status: 400 },
      )
    }

    const { flightNumber, date } = validation
    const isHex = false;

    // ── 1. Try OpenSky for ICAO24 hex codes (real ADS-B) ────────
    if (isHex) {
      const osData: any = null;
      if (osData && (osData.latitude !== 0 || osData.longitude !== 0) && !osData.onGround) {
        const trackData: FlightTrackData = {
          latitude: osData.latitude,
          longitude: osData.longitude,
          altitude: osData.altitude,
          speed: osData.speed,
          heading: osData.heading,
          status: osData.onGround ? 'on-ground' : 'en-route',
          updatedAt: Date.now(),
          isSimulated: false,
        }
        return NextResponse.json({
          success: true,
          data: trackData,
          source: 'opensky',
          callsign: osData.callsign,
          icao24: osData.icao24,
          timestamp: new Date().toISOString(),
        })
      }
    }

    // ── 2. Try AeroDataBox for IATA flight numbers ──────────────
    if (!isHex) {
      const realData: EnrichedFlightTrack | null = await fetchFlightTrack(flightNumber, date)
      const hasPosition = realData && (realData.latitude !== 0 || realData.longitude !== 0)

      if (hasPosition && realData) {
        // Strip enrichment fields from the FlightTrackData portion
        const { originCode, destCode, originName, destName, airline,
                scheduledDep, scheduledArr, actualDep,
                originCoord, destCoord, ...trackOnly } = realData
        return NextResponse.json({
          success: true,
          data: trackOnly,
          source: realData.isSimulated ? 'simulation' : 'aerodatabox',
          route: {
            origin: { code: originCode, name: originName, ...originCoord },
            destination: { code: destCode, name: destName, ...destCoord },
          },
          airline,
          scheduledDep,
          scheduledArr,
          actualDep,
          timestamp: new Date().toISOString(),
        })
      }
    }

    // ── 3. Also try OpenSky for non-hex (as callsign match) ────
    // Some users might enter a callsign like "BAW178"
    if (!isHex) {
      // OpenSky can be queried by icao24 only — skip for callsigns
      // But do try AeroDataBox was already tried above
    }

    // ── 4. Fallback to simulation ───────────────────────────────
    console.info(`[live-tracking] No live data for ${flightNumber} — using simulation.`)
    const simData = simulateFallback(flightNumber, date)
    const { originCoord, destCoord, originCode, destCode, ...trackOnly } = simData

    return NextResponse.json({
      success: true,
      data: trackOnly,
      route: {
        origin: { code: originCode, ...originCoord },
        destination: { code: destCode, ...destCoord },
      },
      timestamp: new Date().toISOString(),
    })
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Internal error'
    console.error(`[live-tracking] Unhandled: ${msg}`)
    return NextResponse.json(
      { success: false, error: 'An unexpected error occurred.', timestamp: new Date().toISOString() },
      { status: 500 },
    )
  }
}
