import type { Metadata } from 'next'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import Link from 'next/link'
import { getAuthenticatedUser } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { calculateTripConfidence } from '@/lib/confidenceEngine'
import { calculateRiskDrift, generateConfidenceTimeline } from '@/lib/driftEngine'
import { evaluateRecovery } from '@/lib/recoveryEngine'
import { calculateArrivalReadiness } from '@/lib/arrivalEngine'
import { DriftIndicator } from '@/components/intelligence/DriftIndicator'
import { ConfidenceTimeline } from '@/components/intelligence/ConfidenceTimeline'
import { RecoveryPanel } from '@/components/intelligence/RecoveryPanel'
import { ArrivalReadinessCard } from '@/components/intelligence/ArrivalReadinessCard'
export const metadata: Metadata = { title: 'Dashboard' }

const stats = [
  {
    label: 'Flights Monitored',
    value: '8',
    change: '+2 this week',
    positive: true,
    color: 'bg-indigo-500/15 text-indigo-400',
  },
  {
    label: 'Avg. Risk Score',
    value: '24',
    change: '↓ 6 pts vs last month',
    positive: true,
    color: 'bg-emerald-500/15 text-emerald-400',
  },
  {
    label: 'Active Alerts',
    value: '1',
    change: 'EK203 — Mon Mar 2',
    positive: false,
    color: 'bg-amber-500/15 text-amber-400',
  },
  {
    label: 'Trips This Year',
    value: '12',
    change: '3 upcoming',
    positive: true,
    color: 'bg-violet-500/15 text-violet-400',
  },
]

const upcomingFlights = [
  {
    id: '1',
    airline: 'Emirates',
    code: 'EK203',
    origin: 'DXB',
    destination: 'DEL',
    date: 'Mon, 2 Mar',
    time: '08:20',
    risk: 34,
    riskLabel: 'Moderate',
    riskVariant: 'warning' as const,
  },
  {
    id: '2',
    airline: 'Air India',
    code: 'AI115',
    origin: 'DEL',
    destination: 'LHR',
    date: 'Fri, 6 Mar',
    time: '02:05',
    risk: 11,
    riskLabel: 'Low',
    riskVariant: 'success' as const,
  },
  {
    id: '3',
    airline: 'British Airways',
    code: 'BA178',
    origin: 'LHR',
    destination: 'JFK',
    date: 'Sun, 15 Mar',
    time: '11:30',
    risk: 8,
    riskLabel: 'Low',
    riskVariant: 'success' as const,
  },
]

function RiskBar({ score }: { score: number }) {
  const color =
    score >= 70 ? 'bg-red-400' : score >= 40 ? 'bg-amber-400' : 'bg-emerald-400'
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-neutral-800">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${score}%` }} />
      </div>
      <span className="text-sm font-medium text-neutral-400">{score}</span>
    </div>
  )
}

export default async function DashboardHome() {
  const user = await getAuthenticatedUser()
  if (!user) redirect('/login')

  // Calculate confidence for the next upcoming flight (EK203)
  const nextFlightConfidence = calculateTripConfidence({
    flightRiskScore: 34,        // EK203 risk score
    congestionScore: 4,          // moderate congestion
    layoverMinutes: 0,           // direct flight
    refundability: 'partial',
    destinationSafetyScore: 55,  // India safety
  })

  // Risk drift — simulating a previous score of 28 (risk has risen)
  const drift = calculateRiskDrift(28, 34, {
    congestionChanged: true,
    weatherChanged: false,
  })

  // Confidence timeline — actionable pre-departure steps
  const timeline = generateConfidenceTimeline(
    nextFlightConfidence.confidenceScore,
    34,
  )

  // Disruption recovery assessment for EK203
  const recovery = evaluateRecovery({
    riskScore: 34,
    congestionLevel: 4,
    layoverMinutes: 0,
  })

  // Arrival readiness — DEL arrival at 14:30 local
  const arrival = calculateArrivalReadiness({
    airportCongestion: 6,
    destinationSafety: 55,
    arrivalHour: 14,
    transportReliability: 52,
  })

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-heading font-bold text-neutral-100">Welcome, {user.email.split('@')[0]}</h1>
          <p className="mt-1.5 text-body text-neutral-400">
            Here&apos;s your travel intelligence overview for today.
          </p>
        </div>
        <Link
          href="/flight-intelligence"
          className="btn-primary hidden sm:inline-flex"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add flight
        </Link>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
        {stats.map((stat) => (
          <Card key={stat.label} variant="default">
            <div className={`mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl text-detail font-bold ${stat.color}`}>
              {stat.value}
            </div>
            <p className="text-detail font-medium text-neutral-100">{stat.label}</p>
            <p className={`mt-0.5 text-caption ${stat.positive ? 'text-emerald-400' : 'text-amber-400'}`}>
              {stat.change}
            </p>
          </Card>
        ))}
      </div>

      {/* Upcoming flights */}
      <Card variant="default" padding="none">
        <div className="flex items-center justify-between border-b border-neutral-800 px-6 py-4">
          <h2 className="text-detail font-semibold text-neutral-100">Upcoming flights</h2>
          <Link
            href="/flight-intelligence"
            className="text-caption font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            View all →
          </Link>
        </div>

        <div className="divide-y divide-neutral-800">
          {upcomingFlights.map((flight) => (
            <div
              key={flight.id}
              className="flex flex-col gap-4 px-6 py-4 transition-colors hover:bg-neutral-800/50 sm:flex-row sm:items-center"
            >
              {/* Airline logo placeholder */}
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-neutral-800 text-xs font-bold text-neutral-400">
                {flight.code.slice(0, 2)}
              </div>

              {/* Flight info */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-neutral-100">{flight.code}</span>
                  <span className="text-neutral-600">·</span>
                  <span className="text-sm text-neutral-400">{flight.airline}</span>
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-neutral-500">
                  <span className="font-medium">{flight.origin}</span>
                  <svg className="h-3 w-3 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                  <span className="font-medium">{flight.destination}</span>
                  <span className="text-neutral-600">·</span>
                  <span>{flight.date}</span>
                  <span>at</span>
                  <span>{flight.time}</span>
                </div>
              </div>

              {/* Risk indicator */}
              <div className="flex items-center gap-3 sm:flex-col sm:items-end">
                <Badge variant={flight.riskVariant} dot>
                  {flight.riskLabel}
                </Badge>
                <RiskBar score={flight.risk} />
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* ─── Trip Confidence — Next Flight ─────── */}
      <Card variant="default">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between px-6 py-5">
          <div className="flex items-center gap-5">
            {/* Mini gauge */}
            <div className="relative flex h-16 w-16 flex-shrink-0 items-center justify-center">
              <svg className="h-16 w-16 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                <circle cx="60" cy="60" r="50" fill="none" stroke="#262626" strokeWidth="8" />
                <circle
                  cx="60" cy="60" r="50" fill="none" strokeWidth="8" strokeLinecap="round"
                  className={nextFlightConfidence.confidenceScore >= 70 ? 'stroke-emerald-400' : nextFlightConfidence.confidenceScore >= 40 ? 'stroke-amber-400' : 'stroke-red-400'}
                  strokeDasharray={`${(nextFlightConfidence.confidenceScore / 100) * 2 * Math.PI * 50} ${2 * Math.PI * 50}`}
                />
              </svg>
              <span className={`absolute text-lg font-extrabold ${nextFlightConfidence.confidenceScore >= 70 ? 'text-emerald-400' : nextFlightConfidence.confidenceScore >= 40 ? 'text-amber-400' : 'text-red-400'}`}>
                {nextFlightConfidence.confidenceScore}
              </span>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-neutral-100">Trip Confidence — EK203</h2>
              <p className="mt-0.5 text-xs text-neutral-400">{nextFlightConfidence.summary.split('.')[0]}.</p>
              <Badge
                variant={nextFlightConfidence.level === 'High' ? 'success' : nextFlightConfidence.level === 'Moderate' ? 'warning' : 'danger'}
                dot
                className="mt-2"
              >
                {nextFlightConfidence.level} Confidence
              </Badge>
            </div>
          </div>
          <Link
            href="/flight-intelligence"
            className="btn-secondary text-xs"
          >
            Run full analysis →
          </Link>
        </div>
      </Card>

      {/* ─── Intelligence Grid ─────────────────────── */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Risk Drift */}
        <DriftIndicator drift={drift} />

        {/* Arrival Readiness */}
        <ArrivalReadinessCard arrival={arrival} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Disruption Recovery */}
        <RecoveryPanel recovery={recovery} />

        {/* Confidence Timeline */}
        <ConfidenceTimeline steps={timeline} />
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Check flight risk', href: '/flight-intelligence', icon: '✈️' },
          { label: 'Destination info', href: '/destination-intelligence', icon: '🗺️' },
          { label: 'AI travel support', href: '/live-support', icon: '💬' },
          { label: 'Emergency mode', href: '/emergency', icon: '🚨' },
        ].map((action) => (
          <Link
            key={action.label}
            href={action.href}
            className="flex flex-col items-center gap-3 rounded-2xl border border-neutral-800 bg-neutral-800/70 p-6 text-center transition-all duration-300 hover:border-indigo-500/30 hover:bg-neutral-800 hover:shadow-glow-sm"
          >
            <span className="text-2xl" role="img" aria-hidden="true">{action.icon}</span>
            <span className="text-caption font-medium text-neutral-400">{action.label}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}
