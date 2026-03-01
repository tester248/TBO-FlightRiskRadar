'use client'

import { useState } from 'react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { RiskBreakdownPanel, ConfidenceGauge } from '@/components/intelligence/RiskBreakdownPanel'
import { WhatIfSimulator } from '@/components/intelligence/WhatIfSimulator'
import { ExplainablePanel } from '@/components/intelligence/ExplainablePanel'
import { DriftIndicator } from '@/components/intelligence/DriftIndicator'
import { ConfidenceTimeline } from '@/components/intelligence/ConfidenceTimeline'
import { RecoveryPanel } from '@/components/intelligence/RecoveryPanel'
import { ArrivalReadinessCard } from '@/components/intelligence/ArrivalReadinessCard'
import type {
  RiskImpactItem,
  TripConfidenceResult,
  RiskDriftResult,
  TimelineStep,
  RecoveryResult,
  ArrivalReadinessResult,
  ExplainableFactor,
} from '@/types'

// ─── Types (local to this page) ──────────────────────────

interface FactorBreakdown {
  name: string
  score: number
  maxScore: number
  icon: string
  description: string
  category: 'core' | 'supplementary'
}

interface RiskResult {
  overallScore: number
  riskLevel: 'Low' | 'Medium' | 'High'
  recommendation: string
  summary: string
  factorBreakdown: FactorBreakdown[]
  refundabilityRisk: number
  layoverRisk: number
  fatigueScore: number
  redEyePenalty: number
  congestionMultiplier: number
  insuranceRecommendation: { recommended: boolean; reason: string }
}

// ─── Risk meter component ────────────────────────────────

function RiskMeter({ score }: { score: number }) {
  const color = score >= 70 ? 'text-red-400' : score >= 40 ? 'text-amber-400' : 'text-emerald-400'
  const bgArc = score >= 70 ? 'stroke-red-400' : score >= 40 ? 'stroke-amber-400' : 'stroke-emerald-400'
  const label = score >= 70 ? 'High Risk' : score >= 40 ? 'Moderate' : 'Low Risk'
  const variant: 'danger' | 'warning' | 'success' = score >= 70 ? 'danger' : score >= 40 ? 'warning' : 'success'

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative flex h-40 w-40 items-center justify-center">
        <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="40" fill="none" stroke="#262626" strokeWidth="8" />
          <circle
            cx="50" cy="50" r="40" fill="none"
            className={bgArc} strokeWidth="8" strokeLinecap="round"
            strokeDasharray={`${(score / 100) * 251.2} 251.2`}
          />
        </svg>
        <div className="text-center">
          <div className={cn('text-4xl font-extrabold', color)}>{score}</div>
          <div className="text-xs font-medium text-neutral-400">/ 100</div>
        </div>
      </div>
      <Badge variant={variant} dot className="text-sm px-3 py-1">
        {label}
      </Badge>
    </div>
  )
}

// ─── Factor bar component ────────────────────────────────

function FactorBar({ factor }: { factor: FactorBreakdown }) {
  const pct = Math.round((factor.score / factor.maxScore) * 100)
  const barColor = pct >= 70 ? 'bg-red-400' : pct >= 40 ? 'bg-amber-400' : 'bg-emerald-400'
  const scoreColor = pct >= 70 ? 'text-red-400' : pct >= 40 ? 'text-amber-400' : 'text-emerald-400'

  return (
    <div className="flex items-start gap-4 rounded-2xl border border-neutral-800 bg-neutral-800/70 p-5 transition-all duration-200 hover:shadow-card">
      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-neutral-800 text-lg" aria-hidden="true">
        {factor.icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-neutral-100">{factor.name}</p>
            {factor.category === 'supplementary' && (
              <span className="rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-400">
                Enhanced
              </span>
            )}
          </div>
          <span className={cn('text-xs font-bold', scoreColor)}>
            {factor.score}/{factor.maxScore}
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-neutral-400">{factor.description}</p>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
          <div
            className={cn('h-full rounded-full transition-all duration-500', barColor)}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  )
}

// ─── Main page ───────────────────────────────────────────

export default function FlightIntelligencePage() {
  const [origin, setOrigin] = useState('DXB')
  const [destination, setDestination] = useState('DEL')
  const [flightDate, setFlightDate] = useState('2026-03-02')
  const [flightNumber, setFlightNumber] = useState('EK203')
  const [durationMinutes, setDurationMinutes] = useState(210)
  const [layoverMinutes, setLayoverMinutes] = useState(0)
  const [isRedEye, setIsRedEye] = useState(false)
  const [refundability, setRefundability] = useState<'full' | 'partial' | 'none'>('partial')
  const [showAdvanced, setShowAdvanced] = useState(false)

  const [result, setResult] = useState<RiskResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const [confidence, setConfidence] = useState<TripConfidenceResult | null>(null)
  const [intel, setIntel] = useState<{
    drift: RiskDriftResult
    timeline: TimelineStep[]
    recovery: RecoveryResult
    arrival: ArrivalReadinessResult
    explainableFactors: ExplainableFactor[]
  } | null>(null)
  const [prevScore, setPrevScore] = useState<number>(0)

  // Auto-fill state from flight number lookup
  const [lookupLoading, setLookupLoading] = useState(false)
  const [flightInfo, setFlightInfo] = useState<{
    airline: string
    status: string
    aircraft: string
  } | null>(null)

  async function lookupFlight(num: string) {
    if (!num.trim()) return
    setLookupLoading(true)
    setFlightInfo(null)
    try {
      const res = await fetch(`/api/lookup-flight?number=${encodeURIComponent(num.trim())}`)
      if (!res.ok) return
      const data = await res.json()
      if (data.origin?.iata) setOrigin(data.origin.iata)
      if (data.destination?.iata) setDestination(data.destination.iata)
      setFlightInfo({
        airline: data.airline ?? '',
        status: data.status ?? '',
        aircraft: data.aircraft ?? '',
      })
    } catch {
      // Ignore lookup failures — user can enter origin/dest manually
    } finally {
      setLookupLoading(false)
    }
  }

  async function handleAnalyze() {
    setLoading(true)
    setError(null)
    setResult(null)
    setSavedMsg(null)
    setConfidence(null)
    setIntel(null)

    try {
      const res = await fetch('/api/flight-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin,
          destination,
          flightNumber,
          refundability,
          durationMinutes,
          layoverMinutes,
          isRedEye,
        }),
      })

      const json = await res.json()

      if (!json.success) {
        setError(json.error ?? 'Analysis failed')
        return
      }

      const a = json.data.riskAssessment
      setResult({
        overallScore: a.overallScore,
        riskLevel: a.riskLevel,
        recommendation: a.recommendation,
        summary: a.summary,
        factorBreakdown: a.factorBreakdown,
        refundabilityRisk: a.refundabilityRisk,
        layoverRisk: a.layoverRisk,
        fatigueScore: a.fatigueScore,
        redEyePenalty: a.redEyePenalty,
        congestionMultiplier: a.congestionMultiplier,
        insuranceRecommendation: a.insuranceRecommendation,
      })

      // Fetch full intelligence report
      try {
        const intelRes = await fetch('/api/intelligence', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            flightRiskScore: a.overallScore,
            congestionScore: Math.round((a.congestionMultiplier - 1) * 50),
            layoverMinutes,
            refundability,
            destinationSafetyScore: 70,
            transportReliability: 65,
            arrivalHour: 14,
            previousRiskScore: prevScore || a.overallScore,
            congestionChanged: a.congestionMultiplier > 1.05,
            weatherChanged: false,
          }),
        })
        const intelJson = await intelRes.json()
        if (intelJson.success) {
          setConfidence(intelJson.data.confidence)
          setIntel({
            drift: intelJson.data.drift,
            timeline: intelJson.data.timeline,
            recovery: intelJson.data.recovery,
            arrival: intelJson.data.arrival,
            explainableFactors: intelJson.data.explainableFactors,
          })
        }
        setPrevScore(a.overallScore)
      } catch {
        // Intelligence is supplementary — don't block main results
      }
    } catch {
      setError('Unable to reach the analysis service. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSaveTrip() {
    if (!result) return
    setSavedMsg(null)

    try {
      const res = await fetch('/api/saved-trips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          flightNumber,
          origin,
          destination,
          date: flightDate,
          riskScore: result.overallScore,
          riskLevel: result.riskLevel,
          airline: flightNumber.slice(0, 2),
        }),
      })
      const json = await res.json()
      if (json.success) {
        setSavedMsg('Trip saved to your history.')
      }
    } catch {
      // silent fail for save
    }
  }

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-heading font-bold text-neutral-100">Flight Intelligence</h1>
        <p className="mt-1.5 text-body text-neutral-400">
          Analyze any flight for real-time risk, delay probability, and AI-powered recommendations.
        </p>
      </div>

      {/* Search form */}
      <Card variant="default">
        <CardHeader>
          <CardTitle>Analyze a flight</CardTitle>
          <CardDescription>Enter your flight details to get an instant risk assessment.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <label htmlFor="flight-number" className="block text-detail font-medium text-neutral-300">
                Flight number
                {lookupLoading && <span className="ml-2 text-[10px] text-indigo-400 animate-pulse">Looking up…</span>}
              </label>
              <input
                id="flight-number"
                className="input"
                value={flightNumber}
                onChange={e => setFlightNumber(e.target.value)}
                onBlur={e => lookupFlight(e.target.value)}
                placeholder="e.g. EK203"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="fi-origin" className="block text-detail font-medium text-neutral-300">Origin</label>
              <input id="fi-origin" className="input" value={origin} onChange={e => setOrigin(e.target.value.toUpperCase())} maxLength={3} placeholder="DXB" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="fi-destination" className="block text-detail font-medium text-neutral-300">Destination</label>
              <input id="fi-destination" className="input" value={destination} onChange={e => setDestination(e.target.value.toUpperCase())} maxLength={3} placeholder="DEL" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="fi-date" className="block text-sm font-medium text-neutral-300">Date</label>
              <input id="fi-date" type="date" className="input" value={flightDate} onChange={e => setFlightDate(e.target.value)} />
            </div>
          </div>

          {/* Auto-filled flight info chip */}
          {flightInfo && (
            <div className="mt-3 flex flex-wrap gap-2">
              {flightInfo.airline && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-400">
                  ✈️ {flightInfo.airline}
                </span>
              )}
              {flightInfo.aircraft && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-800 px-3 py-1 text-xs text-neutral-400">
                  {flightInfo.aircraft}
                </span>
              )}
              {flightInfo.status && (
                <span className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
                  flightInfo.status.toLowerCase().includes('cancel')
                    ? 'bg-red-500/15 text-red-400'
                    : flightInfo.status.toLowerCase().includes('delay')
                    ? 'bg-amber-500/15 text-amber-400'
                    : 'bg-emerald-500/15 text-emerald-400',
                )}>
                  {flightInfo.status}
                </span>
              )}
              <span className="inline-flex items-center text-[10px] text-neutral-600">
                auto-filled from AeroDataBox
              </span>
            </div>
          )}

          {/* Advanced options toggle */}
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="mt-4 flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-brand-700 transition-colors"
          >
            <svg className={cn('h-3.5 w-3.5 transition-transform', showAdvanced && 'rotate-90')} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            Enhanced analysis options
          </button>

          {showAdvanced && (
            <div className="mt-3 grid grid-cols-1 gap-4 rounded-xl border border-neutral-800 bg-neutral-800 p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <label htmlFor="fi-duration" className="block text-detail font-medium text-neutral-300">Duration (min)</label>
                <input id="fi-duration" type="number" className="input" value={durationMinutes} onChange={e => setDurationMinutes(Number(e.target.value))} min={0} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="fi-layover" className="block text-detail font-medium text-neutral-300">Layover (min)</label>
                <input id="fi-layover" type="number" className="input" value={layoverMinutes} onChange={e => setLayoverMinutes(Number(e.target.value))} min={0} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="fi-refund" className="block text-detail font-medium text-neutral-300">Refundability</label>
                <select id="fi-refund" className="input" value={refundability} onChange={e => setRefundability(e.target.value as 'full' | 'partial' | 'none')}>
                  <option value="full">Full refund</option>
                  <option value="partial">Partial refund</option>
                  <option value="none">Non-refundable</option>
                </select>
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="h-4 w-4 rounded border-neutral-300 text-indigo-400 focus:ring-brand-500" checked={isRedEye} onChange={e => setIsRedEye(e.target.checked)} />
                  <span className="text-detail font-medium text-neutral-300">Red-eye flight</span>
                </label>
              </div>
            </div>
          )}

          <div className="mt-5 flex items-center gap-3">
            <Button onClick={handleAnalyze} loading={loading} size="md">
              Analyze flight
            </Button>
            {result && !loading && (
              <span className="flex items-center gap-1.5 text-xs text-neutral-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                Analysis complete
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-500/15 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Results */}
      {result && !loading && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Risk score card */}
          <Card variant="default" padding="lg">
            <CardHeader>
              <CardTitle>Overall Risk Score</CardTitle>
              <CardDescription>{flightNumber} · {origin} → {destination}</CardDescription>
            </CardHeader>
            <CardContent>
              <RiskMeter score={result.overallScore} />

              {/* AI Recommendation */}
              <div className={cn(
                'mt-6 space-y-2 rounded-xl p-4',
                result.overallScore >= 70 ? 'bg-red-500/15' : result.overallScore >= 40 ? 'bg-amber-500/15' : 'bg-emerald-500/15'
              )}>
                <p className={cn(
                  'text-xs font-semibold',
                  result.overallScore >= 70 ? 'text-red-700' : result.overallScore >= 40 ? 'text-amber-700' : 'text-emerald-700'
                )}>
                  AI Recommendation
                </p>
                <p className={cn(
                  'text-sm',
                  result.overallScore >= 70 ? 'text-red-400' : result.overallScore >= 40 ? 'text-amber-400' : 'text-emerald-400'
                )}>
                  {result.recommendation}
                </p>
              </div>

              {/* Insurance advice */}
              {result.insuranceRecommendation && (
                <div className="mt-4 rounded-xl border border-neutral-800 p-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm" aria-hidden="true">🛡️</span>
                    <p className="text-xs font-semibold text-neutral-300">
                      Insurance: {result.insuranceRecommendation.recommended ? 'Recommended' : 'Optional'}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-neutral-400">{result.insuranceRecommendation.reason}</p>
                </div>
              )}

              {/* Congestion multiplier */}
              {result.congestionMultiplier > 1 && (
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-violet-500/15 px-3 py-2 text-xs text-violet-700">
                  <span aria-hidden="true">📡</span>
                  Live congestion multiplier: ×{result.congestionMultiplier.toFixed(2)}
                </div>
              )}

              {/* Save button */}
              <div className="mt-5 flex flex-col gap-2">
                <Button variant="secondary" size="sm" onClick={handleSaveTrip}>
                  Save to trip history
                </Button>
                {savedMsg && (
                  <p className="text-xs text-emerald-400">{savedMsg}</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Risk factors */}
          <div className="space-y-4 lg:col-span-2">
            {/* Core factors */}
            <h2 className="text-detail font-semibold text-neutral-300">Core risk factors</h2>
            {result.factorBreakdown
              .filter(f => f.category === 'core')
              .map(factor => <FactorBar key={factor.name} factor={factor} />)}

            {/* Enhanced factors */}
            <h2 className="mt-6 text-detail font-semibold text-neutral-300">Enhanced analysis</h2>
            {result.factorBreakdown
              .filter(f => f.category === 'supplementary')
              .map(factor => <FactorBar key={factor.name} factor={factor} />)}

            {/* Quick stats */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Refund Risk', value: result.refundabilityRisk, icon: '💳' },
                { label: 'Layover Risk', value: result.layoverRisk, icon: '⏱️' },
                { label: 'Fatigue', value: result.fatigueScore, icon: '😴' },
                { label: 'Red-Eye', value: result.redEyePenalty, icon: '🌙' },
              ].map(stat => (
                <div key={stat.label} className="flex items-center gap-3 rounded-xl border border-neutral-800 bg-neutral-800/70 p-3">
                  <span className="text-lg" aria-hidden="true">{stat.icon}</span>
                  <div>
                    <p className="text-[10px] font-medium text-neutral-400 uppercase tracking-wider">{stat.label}</p>
                    <p className={cn(
                      'text-lg font-bold',
                      stat.value >= 50 ? 'text-amber-400' : 'text-neutral-100'
                    )}>
                      {stat.value}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ─── Confidence Score + What-If ─────────────── */}
      {result && !loading && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Trip Confidence */}
          {confidence && (
            <Card variant="default" padding="lg">
              <CardHeader>
                <CardTitle>Trip Confidence Score</CardTitle>
                <CardDescription>How confident should you feel about this trip?</CardDescription>
              </CardHeader>
              <CardContent>
                <ConfidenceGauge
                  score={confidence.confidenceScore}
                  level={confidence.level}
                  className="mb-5"
                />
                <p className="text-xs leading-relaxed text-neutral-400">{confidence.summary}</p>

                <RiskBreakdownPanel
                  className="mt-5"
                  title="Confidence Breakdown"
                  items={buildImpactItems(result, confidence)}
                />
              </CardContent>
            </Card>
          )}

          {/* What-If Simulator */}
          <WhatIfSimulator
            baseFlightRisk={result.overallScore}
            baseCongestion={Math.round((result.congestionMultiplier - 1) * 50)}
            destinationSafety={70}
          />
        </div>
      )}

      {/* ─── Full Intelligence Panel ──────────────── */}
      {result && !loading && intel && (
        <div className="space-y-6">
          <h2 className="text-detail font-semibold text-neutral-300">Travel Intelligence</h2>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Risk Drift */}
            <DriftIndicator drift={intel.drift} />

            {/* Arrival Readiness */}
            <ArrivalReadinessCard arrival={intel.arrival} />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Recovery */}
            <RecoveryPanel recovery={intel.recovery} />

            {/* Timeline */}
            <ConfidenceTimeline steps={intel.timeline} />
          </div>

          {/* Explainable AI */}
          <ExplainablePanel
            factors={intel.explainableFactors}
            title="How we calculated your scores"
          />
        </div>
      )}
    </div>
  )
}

// ─── Impact items builder ────────────────────────────────

function buildImpactItems(
  result: RiskResult,
  confidence: TripConfidenceResult,
): RiskImpactItem[] {
  const items: RiskImpactItem[] = []

  items.push({
    label: 'Flight risk impact',
    value: confidence.breakdown.flightRiskImpact,
    type: result.overallScore >= 50 ? 'negative' : 'positive',
    icon: '✈️',
  })
  items.push({
    label: 'Congestion impact',
    value: confidence.breakdown.congestionImpact,
    type: result.congestionMultiplier > 1.1 ? 'negative' : 'positive',
    icon: '📡',
  })
  items.push({
    label: 'Layover impact',
    value: confidence.breakdown.layoverImpact,
    type: result.layoverRisk >= 40 ? 'negative' : 'positive',
    icon: '⏱️',
  })
  items.push({
    label: 'Refundability bonus',
    value: confidence.breakdown.refundabilityBonus,
    type: 'positive',
    icon: '💳',
  })
  items.push({
    label: 'Destination safety',
    value: confidence.breakdown.destinationImpact,
    type: confidence.breakdown.destinationImpact >= 15 ? 'positive' : 'negative',
    icon: '🗺️',
  })

  return items
}
