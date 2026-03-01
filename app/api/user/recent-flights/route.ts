/**
 * Recent Flights API — real data from analysisStore + AviationStack live enrichment.
 *
 * GET /api/user/recent-flights
 *   - Returns flights the user has actually analysed (from analysisStore / Supabase)
 *   - Enriches each with live AviationStack status if available
 *   - When no analyses exist yet, falls back to AviationStack live global flights
 *     on popular routes so the dashboard is never blank
 *
 * POST /api/user/recent-flights  (internal — called by flight-analysis route)
 *   - Saves a completed analysis to the store
 */

import { type NextRequest, NextResponse } from 'next/server'
import { getRecentAnalyses } from '@/lib/analysisStore'
import { getDashboardFlights, getLiveFlightStatus, statusToVariant, type AVSFlight } from '@/lib/aviationstack'

export const dynamic = 'force-dynamic'

// ─── Types ─────────────────────────────────────────────────────────────────────

interface DashboardFlight {
  id: string
  airline: string
  code: string
  origin: string
  destination: string
  date: string
  time: string
  risk: number
  riskLabel: string
  riskVariant: 'success' | 'warning' | 'danger' | 'neutral'
  price: number | null
  currency: string | null
  liveStatus: string | null
  depDelay: number | null
  source: 'analysis' | 'aviationstack'
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function riskVariant(score: number): 'success' | 'warning' | 'danger' {
  if (score < 40) return 'success'
  if (score < 70) return 'warning'
  return 'danger'
}

function riskLabel(score: number): string {
  if (score < 40) return 'Low'
  if (score < 70) return 'Moderate'
  return 'High'
}

/** Build a DashboardFlight from a stored analysis (+ optional live enrichment) */
function fromAnalysis(
  analysis: Awaited<ReturnType<typeof getRecentAnalyses>>[number],
  live: AVSFlight | null,
): DashboardFlight {
  return {
    id: analysis.id,
    airline: analysis.airline ?? live?.airline ?? 'Unknown Airline',
    code: analysis.flightNumber ?? `${analysis.origin}→${analysis.destination}`,
    origin: analysis.origin,
    destination: analysis.destination,
    date: analysis.flightDate ?? live?.flightDate ?? analysis.analyzedAt.slice(0, 10),
    time: analysis.depTime ?? (live?.scheduledDep ? live.scheduledDep.slice(11, 16) : '—'),
    risk: analysis.riskScore,
    riskLabel: riskLabel(analysis.riskScore),
    riskVariant: riskVariant(analysis.riskScore),
    price: analysis.price,
    currency: analysis.currency,
    liveStatus: live?.status ?? null,
    depDelay: live?.depDelayMinutes ?? null,
    source: 'analysis',
  }
}

/** Build a DashboardFlight from an AviationStack live feed entry (no stored risk) */
function fromAVS(avs: AVSFlight): DashboardFlight {
  // Use a neutral risk score (50) for live feed flights not yet analysed
  const dummyRisk = 50
  return {
    id: `avs-${avs.flightNumber}-${avs.flightDate}`,
    airline: avs.airline,
    code: avs.flightNumber,
    origin: avs.origin,
    destination: avs.destination,
    date: avs.flightDate,
    time: avs.scheduledDep ? avs.scheduledDep.slice(11, 16) : '—',
    risk: dummyRisk,
    riskLabel: 'Not analysed',
    riskVariant: statusToVariant(avs.status),
    price: null,
    currency: null,
    liveStatus: avs.status,
    depDelay: avs.depDelayMinutes,
    source: 'aviationstack',
  }
}

// ─── GET ──────────────────────────────────────────────────────────────────────

export async function GET(_req: NextRequest) {
  try {
    const analyses = await getRecentAnalyses(10)

    if (analyses.length > 0) {
      // Enrich stored analyses with live status from AviationStack
      const enriched = await Promise.allSettled(
        analyses.map(async (a) => {
          let live: AVSFlight | null = null
          if (a.flightNumber) {
            live = await getLiveFlightStatus(a.flightNumber).catch(() => null)
          }
          return fromAnalysis(a, live)
        }),
      )

      const flights: DashboardFlight[] = enriched
        .filter((r): r is PromiseFulfilledResult<DashboardFlight> => r.status === 'fulfilled')
        .map(r => r.value)

      return NextResponse.json({
        success: true,
        data: { flights, count: flights.length, source: 'analyses' },
        timestamp: new Date().toISOString(),
      })
    }

    // No analyses yet — show real live flights from AviationStack as a seed view
    const liveFlights = await getDashboardFlights(8)

    if (liveFlights.length === 0) {
      // AviationStack unavailable (quota / network) — return empty with a notice
      return NextResponse.json({
        success: true,
        data: {
          flights: [],
          count: 0,
          source: 'empty',
          notice: 'Analyse a flight to build your personal history. Live feed temporarily unavailable.',
        },
        timestamp: new Date().toISOString(),
      })
    }

    const flights = liveFlights.map(fromAVS)

    return NextResponse.json({
      success: true,
      data: {
        flights,
        count: flights.length,
        source: 'aviationstack_live',
        notice: 'Analyse a flight to see your personal history here.',
      },
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('[recent-flights] Error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch recent flights' },
      { status: 500 },
    )
  }
}

