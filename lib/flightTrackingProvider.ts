/**
 * lib/flightTrackingProvider.ts
 *
 * Primary flight tracking data source — AeroDataBox (RapidAPI).
 *
 * - Fetches live position for a flight number + optional date.
 * - Caches results for 2 minutes to respect rate limits.
 * - Returns null on any failure (the caller should fall back to simulation).
 *
 * Env var: AERODATABOX_API_KEY (RapidAPI key)
 */

import type { FlightTrackData, FlightTrackStatus } from '@/types'

// ─── Cache ──────────────────────────────────────────────────────────────────

interface CacheEntry {
  data: FlightTrackData
  expiresAt: number
}

const CACHE_TTL_MS = 2 * 60 * 1000 // 2 minutes
const cache = new Map<string, CacheEntry>()

function getCached(key: string): FlightTrackData | null {
  const entry = cache.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    cache.delete(key)
    return null
  }
  return entry.data
}

function setCache(key: string, data: FlightTrackData): void {
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS })
}

// ─── AeroDataBox response types ─────────────────────────────────────────────

interface AeroLivePosition {
  latitude: number
  longitude: number
  altitude: number   // metres
  speed: number      // km/h
  heading: number
}

interface AeroFlightEntry {
  status: string
  live?: AeroLivePosition | null
  departure?: { airport?: { iata?: string }; actualTimeUtc?: string }
  arrival?: { airport?: { iata?: string }; actualTimeUtc?: string }
}

// ─── Status mapper ──────────────────────────────────────────────────────────

function mapStatus(rawStatus: string): FlightTrackStatus {
  const s = rawStatus.toLowerCase()
  if (s.includes('enroute') || s.includes('en route') || s.includes('airborne')) return 'en-route'
  if (s.includes('departed') || s.includes('taxiing')) return 'departed'
  if (s.includes('approach') || s.includes('descending')) return 'approaching'
  if (s.includes('landed') || s.includes('arrived')) return 'landed'
  if (s.includes('scheduled') || s.includes('on ground') || s.includes('boarding')) return 'on-ground'
  return 'unknown'
}

// ─── Public API ─────────────────────────────────────────────────────────────

/**
 * Fetch live flight position from AeroDataBox.
 *
 * @param flightNumber  IATA flight number, e.g. "EK203"
 * @param date          Optional date string YYYY-MM-DD (defaults to today UTC)
 * @returns FlightTrackData or null when unavailable
 */
export async function fetchFlightTrack(
  flightNumber: string,
  date?: string,
): Promise<FlightTrackData | null> {
  const apiKey = process.env.AERODATABOX_API_KEY
  if (!apiKey) {
    console.warn('[flightTracking] AERODATABOX_API_KEY is not set — skipping API call.')
    return null
  }

  const dateKey = date ?? new Date().toISOString().slice(0, 10)
  const cacheKey = `${flightNumber.toUpperCase()}_${dateKey}`

  // Check cache first
  const cached = getCached(cacheKey)
  if (cached) return cached

  try {
    const encoded = encodeURIComponent(flightNumber.toUpperCase())
    const url = `https://aerodatabox.p.rapidapi.com/flights/number/${encoded}/${dateKey}`

    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'x-rapidapi-key': apiKey,
        'x-rapidapi-host': 'aerodatabox.p.rapidapi.com',
      },
      signal: AbortSignal.timeout(8000),
    })

    if (!res.ok) {
      console.warn(`[flightTracking] AeroDataBox returned ${res.status} for ${flightNumber}`)
      return null
    }

    const json = (await res.json()) as AeroFlightEntry[]

    if (!Array.isArray(json) || json.length === 0) {
      console.warn(`[flightTracking] No flight entries for ${flightNumber}`)
      return null
    }

    // Use the first matching entry
    const flight = json[0]

    // If there's a live position, use it
    if (flight.live) {
      const data: FlightTrackData = {
        latitude: flight.live.latitude,
        longitude: flight.live.longitude,
        altitude: Math.round(flight.live.altitude * 3.28084), // metres → feet
        speed: Math.round(flight.live.speed * 0.539957),      // km/h → knots
        heading: flight.live.heading ?? 0,
        status: mapStatus(flight.status),
        updatedAt: Date.now(),
        isSimulated: false,
      }
      setCache(cacheKey, data)
      return data
    }

    // Flight exists but no live position — let the caller fall back to simulation
    console.info(`[flightTracking] ${flightNumber}: no live position (status: ${flight.status}). Falling back.`)
    return null
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error)
    console.warn(`[flightTracking] AeroDataBox fetch failed: ${msg}`)
    return null
  }
}
