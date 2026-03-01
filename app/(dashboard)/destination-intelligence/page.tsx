'use client'

import { useState, useEffect, useCallback } from 'react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/utils'

// ─── Types ───────────────────────────────────────────────

interface WeatherCondition {
  summary: string
  temperature: number
  humidity: number
  windSpeed: number
  icon: string
}

interface EmergencyContact {
  service: string
  number: string
  notes?: string
}

interface TransportSuggestion {
  type: string
  name: string
  description: string
  estimatedCost: string
}

interface DestinationData {
  iata: string
  city: string
  country: string
  flag: string
  timezone: string
  weather: WeatherCondition
  safetyScore: number
  disruptionIndex: number
  advisoryLevel: 'none' | 'low' | 'moderate' | 'high'
  advisoryNotes: string[]
  emergencyContacts: EmergencyContact[]
  transportation: TransportSuggestion[]
  culturalTips: string[]
  topAlternatives: string[]
}

const badgeVariantMap: Record<string, 'success' | 'warning' | 'danger'> = {
  none: 'success',
  low: 'success',
  moderate: 'warning',
  high: 'danger',
}

const defaultCodes = [
  'DXB', 'DEL', 'LHR', 'JFK', 'NRT', 'SIN', 'BKK', 'FRA',
  'CDG', 'AMS', 'BOM', 'SYD', 'HKG', 'ICN', 'LAX', 'AUH',
  'IST', 'DOH', 'MAD', 'FCO', 'ATL', 'HND', 'KUL', 'MNL',
]

// ─── Safety score badge ──────────────────────────────────

function SafetyScoreBadge({ score }: { score: number }) {
  const color = score >= 80 ? 'text-emerald-400' : score >= 60 ? 'text-amber-400' : 'text-red-400'
  const bg = score >= 80 ? 'bg-emerald-500/15' : score >= 60 ? 'bg-amber-500/15' : 'bg-red-500/15'
  const label = score >= 80 ? 'Safe' : score >= 60 ? 'Moderate' : 'Caution'

  return (
    <div className={cn('flex items-center gap-2 rounded-xl px-3 py-2', bg)}>
      <span className={cn('text-2xl font-bold', color)}>{score}</span>
      <div>
        <p className={cn('text-xs font-semibold', color)}>{label}</p>
        <p className="text-[10px] text-neutral-400">Safety score</p>
      </div>
    </div>
  )
}

// ─── Main page ───────────────────────────────────────────

export default function DestinationIntelligencePage() {
  const [query, setQuery] = useState('')
  const [destinations, setDestinations] = useState<DestinationData[]>([])
  const [selected, setSelected] = useState<DestinationData | null>(null)
  const [loading, setLoading] = useState(true)

  // Load default destinations on mount
  useEffect(() => {
    async function loadDefaults() {
      setLoading(true)
      try {
        const results = await Promise.all(
          defaultCodes.map(async (iata) => {
            const res = await fetch('/api/destination-analysis', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ iata }),
            })
            const json = await res.json()
            return json.success ? json.data as DestinationData : null
          })
        )
        const valid = results.filter((d): d is DestinationData => d !== null)
        setDestinations(valid)
        if (valid.length > 0) setSelected(valid[0])
      } catch {
        // fallback — keep empty
      } finally {
        setLoading(false)
      }
    }
    loadDefaults()
  }, [])

  // Search handler — merges new results into existing list (no replace)
  const handleSearch = useCallback(async (q: string) => {
    if (q.trim().length < 2) return
    try {
      const res = await fetch('/api/destination-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q.trim() }),
      })
      const json = await res.json()
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        // Merge search results in; don't wipe the existing list
        setDestinations(prev => {
          const existing = new Set(prev.map((d: DestinationData) => d.iata))
          const fresh = (json.data as DestinationData[]).filter(d => !existing.has(d.iata))
          return [...prev, ...fresh]
        })
        setSelected(json.data[0])
      }
    } catch {
      // silent
    }
  }, [])

  const filtered = query.trim().length > 0
    ? destinations.filter(d =>
        d.city.toLowerCase().includes(query.toLowerCase()) ||
        d.iata.toLowerCase().includes(query.toLowerCase()) ||
        d.country.toLowerCase().includes(query.toLowerCase())
      )
    : destinations

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-heading font-bold text-neutral-100">Destination Intelligence</h1>
        <p className="mt-1.5 text-body text-neutral-400">
          Safety scores, emergency contacts, transport options, and cultural tips for every destination.
        </p>
      </div>

      {/* Search */}
      <div className="flex gap-3">
        <div className="relative flex-1 max-w-md">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            className="input pl-10"
            placeholder="Search city or IATA code…"
            value={query}
            onChange={e => {
              setQuery(e.target.value)
              if (e.target.value.length >= 2) handleSearch(e.target.value)
            }}
            aria-label="Search destinations"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-800 border-t-brand-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* List */}
          <div className="space-y-3 max-h-[600px] overflow-y-auto">
            {filtered.map(dest => (
              <button
                key={dest.iata}
                onClick={() => setSelected(dest)}
                className={cn(
                  'flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-all duration-200',
                  selected?.iata === dest.iata
                    ? 'border-indigo-500/30 bg-indigo-500/15 shadow-soft'
                    : 'border-neutral-800 bg-neutral-800/70 hover:border-neutral-300 hover:shadow-soft'
                )}
              >
                <span className="text-2xl" role="img" aria-label={dest.country}>{dest.flag}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-detail font-semibold text-neutral-100">{dest.city}</p>
                  <p className="text-caption text-neutral-400">{dest.iata} · {dest.country}</p>
                </div>
                <Badge variant={badgeVariantMap[dest.advisoryLevel]} className="flex-shrink-0">
                  {dest.advisoryLevel}
                </Badge>
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="rounded-xl border border-dashed border-neutral-800 py-8 text-center text-sm text-neutral-400">
                No destinations found
              </p>
            )}
          </div>

          {/* Detail panel */}
          {selected && (
            <div className="space-y-4 lg:col-span-2">
              {/* Header card */}
              <Card variant="default">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <span className="text-4xl" role="img" aria-label={selected.country}>{selected.flag}</span>
                    <div>
                      <h2 className="text-title font-bold text-neutral-100">{selected.city}</h2>
                      <p className="text-detail text-neutral-400">{selected.iata} · {selected.country}</p>
                      <p className="text-caption text-neutral-400">{selected.timezone}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <SafetyScoreBadge score={selected.safetyScore} />
                    <Badge variant={badgeVariantMap[selected.advisoryLevel]} dot className="text-sm px-3 py-1.5">
                      {selected.advisoryLevel.charAt(0).toUpperCase() + selected.advisoryLevel.slice(1)} advisory
                    </Badge>
                  </div>
                </div>
              </Card>

              <div className="grid grid-cols-2 gap-4">
                {/* Weather */}
                <Card variant="muted">
                  <CardHeader>
                    <CardTitle>Current Weather</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-3">
                      <span className="text-3xl">{selected.weather.icon}</span>
                      <p className="text-3xl font-bold text-neutral-100">{selected.weather.temperature}°C</p>
                    </div>
                    <p className="mt-1 text-sm text-neutral-400">{selected.weather.summary}</p>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-neutral-400">
                      <span>Humidity: {selected.weather.humidity}%</span>
                      <span>Wind: {selected.weather.windSpeed} km/h</span>
                    </div>
                  </CardContent>
                </Card>

                {/* Disruption index */}
                <Card variant="muted">
                  <CardHeader>
                    <CardTitle>Disruption Index</CardTitle>
                    <CardDescription>Airport & airspace congestion</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className={cn('text-3xl font-bold', selected.disruptionIndex >= 50 ? 'text-amber-400' : 'text-emerald-400')}>
                      {selected.disruptionIndex}
                      <span className="text-sm font-normal text-neutral-400"> / 100</span>
                    </p>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
                      <div
                        className={cn('h-full rounded-full', selected.disruptionIndex >= 50 ? 'bg-amber-400' : 'bg-emerald-400')}
                        style={{ width: `${selected.disruptionIndex}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Emergency contacts */}
              <Card variant="default">
                <CardHeader>
                  <CardTitle>Emergency Contacts</CardTitle>
                  <CardDescription>Local emergency numbers for {selected.country}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {selected.emergencyContacts.map((contact) => (
                      <div key={contact.service} className="flex items-center justify-between rounded-xl bg-neutral-800 p-3">
                        <div>
                          <p className="text-sm font-medium text-neutral-100">{contact.service}</p>
                          {contact.notes && <p className="text-xs text-neutral-400">{contact.notes}</p>}
                        </div>
                        <a
                          href={`tel:${contact.number}`}
                          className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                        >
                          {contact.number}
                        </a>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Transportation */}
              <Card variant="default">
                <CardHeader>
                  <CardTitle>Getting Around</CardTitle>
                  <CardDescription>Transport from {selected.iata} airport</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {selected.transportation.map((t) => (
                      <div key={t.name} className="flex items-start justify-between gap-4 rounded-xl border border-neutral-800 p-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <Badge variant="neutral" className="text-[10px]">{t.type}</Badge>
                            <p className="text-sm font-semibold text-neutral-100">{t.name}</p>
                          </div>
                          <p className="mt-1 text-xs text-neutral-400">{t.description}</p>
                        </div>
                        <span className="flex-shrink-0 text-sm font-bold text-neutral-300">{t.estimatedCost}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Cultural tips */}
              <Card variant="default">
                <CardHeader>
                  <CardTitle>Cultural Tips</CardTitle>
                  <CardDescription>Know before you go</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {selected.culturalTips.map((tip, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-[10px] font-bold text-indigo-400">
                          {i + 1}
                        </span>
                        <span className="text-sm text-neutral-400">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              {/* Advisories */}
              <Card variant="default">
                <CardHeader>
                  <CardTitle>Travel Advisories</CardTitle>
                  <CardDescription>Entry requirements & notes</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {selected.advisoryNotes.map((note, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <svg className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="text-sm text-neutral-400">{note}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              {/* Alternative airports */}
              {selected.topAlternatives.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-neutral-400">Alternative airports:</span>
                  {selected.topAlternatives.map(alt => (
                    <button
                      key={alt}
                      onClick={() => {
                        const found = destinations.find(d => d.iata === alt)
                        if (found) setSelected(found)
                      }}
                      className="rounded-lg border border-neutral-800 bg-neutral-800 px-2 py-1 text-xs font-medium text-neutral-400 hover:border-indigo-500/30 hover:bg-indigo-500/15 hover:text-indigo-400 transition-colors"
                    >
                      {alt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
