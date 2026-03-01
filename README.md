# FlightRiskRadar ✈️🛡️

**The "Waze for Air Travel" — Predictive Flight Risk Intelligence with Real-Time Tracking & AI Assistant**

> *Know the risk before you book. Track your flight live. Get instant AI help — by voice or chat.*

[![TBO Hackathon 2026](https://img.shields.io/badge/TBO%20Hackathon-2026-blue)](#)
[![Next.js](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org)
[![Groq AI](https://img.shields.io/badge/Groq-Llama%203.3%2070B-purple)](https://groq.com)
[![TBO Air API](https://img.shields.io/badge/TBO%20Air%20API-v10-orange)](#)
[![AeroDataBox](https://img.shields.io/badge/AeroDataBox-RapidAPI-yellow)](#)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org)

---

## 🎯 What Is FlightRiskRadar?

FlightRiskRadar is a full-stack flight intelligence platform built for the **TBO Hackathon 2026**. It combines real-time flight search via the **TBO Air API**, live flight tracking via **AeroDataBox**, multi-source risk scoring, and an **AI travel assistant** (text + voice) — all in a single Next.js 15 App Router application.

**Core Innovation:**
Most flight apps show you schedules. FlightRiskRadar shows you flights **plus** a 0–100 risk score aggregated from seven live data sources — delay history, weather, airline performance, route congestion, FAA ground advisories, government travel warnings, and GPS interference — explained in plain English by Groq AI.

---

## 🏆 Hackathon Alignment

**Track:** End Traveler-Focused Experience

| Journey Phase | Pain Point | FlightRiskRadar Solution |
|---|---|---|
| **Before booking** | *Will my flight be delayed?* | Risk score (0–100) from 7 live data sources per flight |
| **Choosing a date** | *Which day is cheapest?* | Price Calendar — cheapest fare per day for a month via TBO Calendar Fare |
| **During search** | *What airline operates EK203?* | Auto-fill origin/destination from flight number lookup |
| **Live travel** | *Where is my flight right now?* | Live map with real GPS or schedule-interpolated position |
| **Anytime** | *I need quick answers* | Voice Companion + AI Chat — hands-free, natural-language answers |
| **Disruption** | *My flight is high risk* | Hotel recovery suggestions via TBO Hotel API |

---

## 🚀 Features

### 1. Flight Intelligence (`/flight-intelligence`) — AI-powered risk analysis

The flagship feature. Two search modes — no manual origin/destination required.

**Tab 1 — Track by Flight Number**
- Enter any IATA flight number (e.g. `EK203`, `AI101`, `6E2341`)
- **AeroDataBox** auto-resolves: airline, origin/destination city + IATA, scheduled/revised dep & arr, aircraft type, status
- A **FlightHeader card** shows the full route with a live status badge (Scheduled / In Flight / Delayed / Cancelled)
- Risk analysis triggers automatically — no extra button press needed
- Risk bands: 🟢 Low (0–39) / 🟡 Moderate (40–69) / 🔴 High (70–100)
- Groq AI recommendation displayed directly under the score

**Tab 2 — Search Route + Compare**
- 3 inputs: Origin IATA code | Destination IATA code | Date
- Calls **TBO Air API** for live fare inventory — real flights, real prices
- Each result row shows: airline, flight number, departure → arrival time, duration, stops, price (₹/AED), risk badge
- "Deep Analysis" on any row runs the full risk engine for that exact flight
- Popular route presets: Delhi↔Dubai, London→Delhi, Delhi→Mumbai

**Shared risk engine (both tabs) — 7 live sources:**
- **0–100 risk score** from weighted historical delays + live weather + airline performance + route congestion
- **FAA NASSTATUS** — active US ground stops / ground delay programs (no API key)
- **US State Dept Travel Advisories** — Level 1–4 advisory for destination country (no API key)
- **gpsjam.org GPS Interference** — GNSS anomaly grid for origin and destination regions (no API key)
- 11-factor breakdown with impact bars (core + supplementary categories)
- Groq Llama 3.3 70B AI narrative summary + recommendation
- Live congestion multiplier from AeroDataBox airport delay index
- Insurance recommendation (recommended / optional) with reason
- Trip Confidence Score, What-If Simulator, Explainable AI panel, Drift Indicator, Confidence Timeline, Recovery Panel, Arrival Readiness
- Data attribution: `Live · AeroDataBox + OpenWeather + FAA + State Dept + GPSJam + Groq AI`

### 2. Price Calendar (`/api/tbo-calendar`)
- Returns cheapest available fare per day for any route + month
- Batched parallel TBO searches (5 dates at a time)
- Highlights the single cheapest date in the month
- Endpoint: `GET /api/tbo-calendar?origin=DEL&destination=DXB&year=2026&month=3`

### 3. Fare Quote + Confirmation (`/api/tbo-farequote`)
- Confirms exact price for a selected flight before booking
- Returns price-change flag, refundability, mini fare rules (cancellation/reissue charges & windows)
- Endpoint: `POST /api/tbo-farequote` `{ traceId, resultIndex }`

### 4. Live Flight Tracking (`/live-intelligence`)
- Real-time flight position via **AeroDataBox** with `?withLocation=true`
- 4-tier position strategy:
  1. **Live GPS** — from AeroDataBox when aircraft is airborne
  2. **Schedule-interpolated** — great-circle position derived from scheduled dep/arr times
  3. **On ground at origin** — when departed or cancelled
  4. **Landed at destination** — when flight has arrived
- Displays airline name, scheduled / actual departure, scheduled arrival
- Source badge: `Live · AeroDataBox` vs `Simulated`
- Auto-refresh every 20 seconds
- Interactive Leaflet map with aircraft position marker and route line

### 5. AI Chat Assistant (`/ai-chat` + dashboard chat)
- Powered by **Groq Llama 3.3 70B** via `/api/chat`
- Full flight context awareness: origin, destination, flight number, risk scores
- Markdown-rendered responses
- Available on every dashboard page via the search bar

### 6. Voice Companion (global floating FAB)
- Hands-free AI travel assistant on all dashboard pages
- Web Speech API in/out — zero cost, no third-party service
- States: idle → listening (pulsing red) → processing (amber spinner) → speaking (emerald)
- Last 8 messages sent as context to `/api/voice-chat`
- Voice-optimised system prompt (2–4 short sentences, no markdown for TTS)

### 7. Destination Intelligence (`/destination-intelligence`)
- Country-level travel intelligence: visa requirements, safety index, best travel months
- Currency exchange rates, local tips, weather patterns
- AI-generated destination summaries

### 8. Saved Trips (`/saved-trips`)
- Save and manage upcoming & past trips
- Per-trip risk overview with alert count

### 9. Emergency Support (`/emergency`)
- Quick-access emergency contacts and travel disruption guidance
- AI-powered live support chat

---

## 🏗️ Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                    Next.js 15 App Router                       │
│           TypeScript · Tailwind CSS · React 19                 │
│                                                                │
│  Pages (app/(dashboard)/*)                                     │
│  ├── /dashboard            — stats + recent flights            │
│  ├── /flight-intelligence  — search + risk per flight          │
│  ├── /live-intelligence    — real-time map + telemetry         │
│  ├── /destination-intelligence                                 │
│  ├── /saved-trips                                              │
│  ├── /ai-chat                                                  │
│  └── /emergency                                                │
│                                                                │
│  API Routes (app/api/*)                                        │
│  ├── /tbo-search        — flight search + AeroDataBox risk     │
│  ├── /tbo-farequote     — confirm fare before booking          │
│  ├── /tbo-calendar      — cheapest fare per day (month)        │
│  ├── /live-tracking     — real-time position                   │
│  ├── /flight-analysis   — deep per-flight risk (7 sources)     │
│  ├── /lookup-flight     — callsign → origin/dest auto-fill     │
│  ├── /chat              — Groq AI (text)                       │
│  ├── /voice-chat        — Groq AI (voice-optimised)            │
│  └── /user/stats|recent-flights                                │
└────────────────────────────────────────────────────────────────┘
                              │
           ┌──────────────────┼──────────────────┐
           ▼                  ▼                  ▼
┌─────────────────┐  ┌─────────────────┐  ┌──────────────────┐
│  TBO Air API    │  │  AeroDataBox    │  │   Groq AI        │
│  (UAT)          │  │  (RapidAPI)     │  │   Llama 3.3 70B  │
│                 │  │                 │  │                  │
│ • Authenticate  │  │ • Airport delays│  │ • /chat          │
│ • Search        │  │ • Flight lookup │  │ • /voice-chat    │
│ • FareQuote     │  │ • Live position │  │ • /flight-       │
│ • FareRule      │  │ • Route stats   │  │   analysis       │
│ • Calendar Fare │  └─────────────────┘  └──────────────────┘
└─────────────────┘
           │
┌─────────────────┐  ┌─────────────────┐
│  OpenWeather    │  │  TBO Hotel API  │
│ • 5-day forecast│  │ • City search   │
│ • Weather risk  │  │ • Recovery opts │
└─────────────────┘  └─────────────────┘
```

### Risk Score Formula

```
Risk Score (0–100) =

Core (weighted base):
  Historical Delay Rate   × 40%   (AeroDataBox airport departure stats)
  Weather Risk Score      × 30%   (OpenWeather forecast → 0–100)
  Route Reliability Score × 20%   (AeroDataBox delay index normalised)
  Airline Performance     × 10%   (AeroDataBox on-time rate)

Supplementary (15% combined, averaged across 7 factors):
  Refundability Risk              (full=0 / partial=35 / none=75)
  Layover Risk                    (direct=0, tight <60 min → 85)
  Fatigue Score                   (long-haul penalty, caps at 80)
  Red-Eye Penalty                 (overnight flight → +20)
  FAA Ground Advisory             (clear=0, ground delay=30–70, ground stop=90)
  US Travel Advisory              (L1=0, L2=25, L3=60, L4 Do-Not-Travel=90)
  GPS Interference                (none=0, low=15, medium=40, high=75)

× Congestion Multiplier           (1.0 – 1.3, from AeroDataBox aircraft count)
```

---

## 🔌 API Credentials (Hackathon UAT)

### TBO Air API
| Field | Value |
|---|---|
| Auth URL | `http://Sharedapi.tektravels.com/SharedData.svc/rest/Authenticate` |
| Search URL | `http://api.tektravels.com/BookingEngineService_Air/AirService.svc/rest/Search` |
| FareQuote URL | `http://api.tektravels.com/BookingEngineService_Air/AirService.svc/rest/FareQuote` |
| FareRule URL | `http://api.tektravels.com/BookingEngineService_Air/AirService.svc/rest/FareRule` |
| Client ID | `ApiIntegrationNew` |
| Username | `Hackathon` |
| Password | `Hackathon@1234` |
| Token TTL | 24 hrs (00:00–23:59) — cached in-process, generated once per day |

### TBO B2B Portal
| Field | Value |
|---|---|
| URL | https://api.tektravels.com |
| Username | `Hackathon` |
| Password | `Hackathon@123` |

### Other APIs
| Service | Purpose | Auth | Free Tier |
|---|---|---|---|
| **AeroDataBox** (RapidAPI) | Live positions, delays, flight lookup | `RAPIDAPI_KEY` | 500 req/month |
| **OpenWeather** | 5-day weather forecast | `OPENWEATHER_API_KEY` | 1,000 req/day |
| **Groq** | Llama 3.3 70B inference | `GROQ_API_KEY` | 14,400 req/day |
| **FAA NASSTATUS** | US airport ground stops / delays | None | Unlimited |
| **US State Dept RSS** | Travel advisory levels by country | None | Unlimited |
| **gpsjam.org** | GPS/GNSS interference hex grid | None | Unlimited |

---

## 📁 Project Structure

```
FlightRiskRadar/
├── app/
│   ├── (dashboard)/
│   │   ├── dashboard/
│   │   ├── flight-intelligence/
│   │   ├── live-intelligence/
│   │   ├── destination-intelligence/
│   │   ├── saved-trips/
│   │   ├── ai-chat/
│   │   └── emergency/
│   └── api/
│       ├── tbo-search/
│       ├── tbo-farequote/
│       ├── tbo-calendar/
│       ├── live-tracking/
│       ├── flight-analysis/
│       ├── lookup-flight/
│       ├── chat/
│       ├── voice-chat/
│       └── user/
├── lib/
│   ├── tboAir.ts                 # Auth + Search + FareQuote + FareRule + Calendar
│   ├── tboHotel.ts               # TBO Hotel client
│   ├── flightTrackingProvider.ts # AeroDataBox position, enrichment, 60+ airport coords
│   ├── aerodatabox.ts            # Delays, lookup, route stats
│   ├── openweather.ts            # OpenWeather forecast + risk scoring
│   ├── faaStatus.ts              # FAA NASSTATUS ground stops & delays (no key)
│   ├── travelAdvisory.ts         # US State Dept RSS advisory levels (no key)
│   ├── gpsJam.ts                 # gpsjam.org GPS interference grid (no key)
│   ├── riskEngine.ts             # Weighted risk calculation (11 factors)
│   ├── groq.ts                   # Groq client config
│   └── airports.ts               # IATA lookup + country mapping
├── components/
│   ├── chat/DashboardChat.tsx
│   ├── voice/VoiceCompanion.tsx   # Floating voice FAB
│   ├── intelligence/FlightTrackMap.tsx
│   └── ui/                        # Card, Badge, shared primitives
└── types/index.ts
```

---

## 🛠️ Local Setup

```bash
git clone https://github.com/tester248/FlightRiskRadar.git
cd FlightRiskRadar
npm install
cp .env.example .env.local   # fill in GROQ_API_KEY, RAPIDAPI_KEY, OPENWEATHER_API_KEY
npm run dev                  # → http://localhost:3000
```

### Required `.env.local` Keys

```dotenv
TBO_AIR_CLIENT_ID=ApiIntegrationNew
TBO_AIR_USERNAME=Hackathon
TBO_AIR_PASSWORD=Hackathon@1234

TBO_HOTEL_BASE_URL=http://api.tbotechnology.in/TBOHolidays_HotelAPI
TBO_HOTEL_USERNAME=hackathontest
TBO_HOTEL_PASSWORD=Hac@98147521

GROQ_API_KEY=your_groq_key
RAPIDAPI_KEY=your_rapidapi_key
OPENWEATHER_API_KEY=your_openweather_key
```

---

## 🧪 Key Endpoint Reference

```bash
# Search flights + risk
POST /api/tbo-search
{ "origin": "DEL", "destination": "DXB", "date": "2026-03-15", "adults": 1 }

# Confirm fare (call after search, before booking)
POST /api/tbo-farequote
{ "traceId": "<from search>", "resultIndex": "<from search>" }

# Price calendar — cheapest fare per day
GET /api/tbo-calendar?origin=DEL&destination=DXB&year=2026&month=3

# Live flight position
POST /api/live-tracking
{ "flightNumber": "EK203" }

# AI chat
POST /api/chat
{ "message": "Is EK203 usually on time?", "context": { "origin": "DXB" } }
```

---

## 🔄 TBO Booking Flow

```
Authenticate → Search → [FareRule] → FareQuote → [SSR] → Ticket (LCC) / Book + Ticket (Non-LCC) → GetBookingDetails
```

- **LCC** (IndiGo, SpiceJet, GoAir, FlyDubai, AirAsia): `Search → FareQuote → Ticket`
- **Non-LCC / GDS** (Amadeus, Galileo, Emirates NDC): `Search → FareQuote → Book → Ticket`
- TraceId valid 15 minutes — same across FareRule, FareQuote, Book, Ticket
- Token valid midnight-to-midnight — generated once per day

---

## 🗺️ Live Tracking Position Strategy

| Priority | Condition | Source |
|---|---|---|
| 1 | Aircraft airborne + AeroDataBox GPS available | **Live GPS** |
| 2 | En-route / departed, no GPS | **Schedule interpolation** (dep→arr time ratio × great circle) |
| 3 | On ground / cancelled | **Origin airport coords** |
| 4 | Landed | **Destination airport coords** |
| 5 | AeroDataBox unavailable | **Simulation fallback** (`isSimulated: true`) |

---

## � Zero-Key Intelligence Sources

Three free public APIs contribute to the risk score with no API key required:

| Source | Endpoint | Updates | What it provides |
|---|---|---|---|
| **FAA NASSTATUS** | `nasstatus.faa.gov/api/airport-status-information` | Real-time | Ground stops, ground delay programs for all major US airports |
| **US State Dept** | `travel.state.gov/…/travelrss.xml` | Daily | Level 1–4 travel advisories per country |
| **gpsjam.org** | `gpsjam.org/api/hexmap` | Daily | GPS/GNSS interference percentage per H3 hex cell from ADS-B data |

All three are fetched in parallel alongside AeroDataBox/OpenWeather and degrade gracefully (score defaults to 0) if the endpoint is unreachable.

---

## �🎙️ Voice Companion

Tap the mic FAB (bottom-right) on any dashboard page:

1. Browser requests mic permission once
2. Speak your question — Web Speech API transcribes
3. Groq Llama 3.3 70B responds in 2–4 spoken sentences
4. Browser reads the response aloud via SpeechSynthesis
5. Full transcript panel with last 8 exchanges

100% browser-native — no third-party TTS/STT service, zero extra cost.

---

## 📄 License

MIT — Built for TBO Hackathon 2026.

---

*FlightRiskRadar — Because air travel deserves transparency.*
