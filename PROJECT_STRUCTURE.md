# FlightRiskRadar - Project Structure

**Last Updated:** February 26, 2026 (Optimized for 2-day deadline)  
**Architecture:** Local-first FastAPI backend with minimal cloud dependencies

---

## ⚡ 2-Day Development Strategy

**Timeline:** Feb 26 - Feb 28, 2026  
**Approach:** Build locally first, deploy to GCP only if time permits  
**Focus:** Core functionality over infrastructure complexity

---

## 📁 Workspace Organization

```
FlightRiskRadar/
│
├── modules/                          # Core application modules
│   ├── frontend/                     # Next.js 16 + React 19 UI
│   ├── backend/                      # FastAPI Python backend (LOCAL)
│   ├── tbo-integration/              # TBO API integration
│   │   ├── air-api/                  # Flight search (✅ Tested, 270 flights found)
│   │   ├── hotel-api/                # Hotel search (✅ Tested, 2,845 hotels)
│   │   └── recovery-agent/           # Recovery recommendations
│   ├── data-sources/                 # Data layer
│   │   ├── opensky/                  # Historical flight data (FREE, no API key!)
│   │   ├── weather/                  # OpenWeather API (1,000 free/day)
│   │   └── groq/                     # Groq AI (14,400 free/day, ultra-fast!)
│   └── shared/                       # Shared code across modules
│       ├── types/                    # Pydantic models
│       ├── utils/                    # Utility functions
│       └── config/                   # Environment configs
│
├── docs/                             # Documentation
│   ├── modules/                      # Per-module dev guides
│   │   ├── MODULE_1_FRONTEND.md
│   │   ├── MODULE_2_BACKEND.md
│   │   ├── MODULE_3_TBO_INTEGRATION.md
│   │   ├── MODULE_4_DATA_SOURCES.md
│   │   └── MODULE_5_TESTING.md
│   ├── api/                          # API documentation
│   └── architecture/                 # System design docs
│
├── tests/                            # Testing suite
│   ├── unit/                         # Unit tests per module
│   ├── integration/                  # Cross-module integration tests
│   └── api/                          # API endpoint tests
│
├── .dev-setup/                       # Development environment setup
│   ├── install-dependencies.sh       # Install all dependencies
│   ├── setup-env-vars.sh             # Configure environment variables
│   └── start-local-dev.sh            # Start all services locally
│
├── prototype/                        # LEGACY: Original prototypes (DO NOT EDIT)
│   ├── flightriskr/                  # Next.js prototype (migrate → frontend)
│   └── flightriskradar-main/         # Cloud functions prototype (migrate → backend)
│
├── apicreds.txt                      # TBO API credentials
├── README.md                         # Main project documentation
├── PROJECT_STRUCTURE.md              # This file
└── TEAM_COLLABORATION.md             # Team workflow guide

```

---

## 🎯 Module Ownership & Responsibilities

### Module 1: Frontend (React UI)
**Location:** `modules/frontend/`  
**Tech Stack:** React 18, TypeScript, Next.js 16, Tailwind CSS  
**Team Members:** UI/UX developers  
**Blockers:** None (can start immediately with mock data)  
**Dependencies:** Module 2 (backend API endpoints)

**Key Files:**
- `src/app/flight-intelligence/page.tsx` - Main flight search UI
- `src/components/flight/` - Flight cards, risk displays
- `src/hooks/useFlightSearch.ts` - API integration hook
- `src/app/api/search-flights/route.ts` - Next.js API route (proxy to backend)

**TODO:**
- [ ] Migrate from `prototype/flightriskr/`
- [ ] Update API endpoints to call Module 2 backend
- [ ] Add TBO recovery options UI components
- [ ] Implement loading states and error handling

---

### Module 2: Backend (FastAPI)
**Location:** `modules/backend/`  
**Tech Stack:** FastAPI, Python 3.11, Google Gemini API, httpx  
**Team Members:** Backend developers  
**Blockers:** None - runs locally  
**Dependencies:** Module 3 (TBO Integration), Module 4 (data sources)

**Key Files:**
- `main.py` - FastAPI app with CORS
- `routers/search.py` - POST /search endpoint
- `services/risk_analyzer.py` - Risk calculation logic
- `services/tbo_client.py` - TBO API wrapper

**TODO:**
- [ ] Create FastAPI structure with /search endpoint
- [ ] Integrate TBO Air API (from Module 3)
- [ ] Add risk calculation using OpenSky + Weather data
- [ ] Return hotel recovery when risk > 70%
- [ ] Add environment variable management
- [ ] Deploy to GCP (staging environment)

---

### Module 3: TBO Integration
**Location:** `modules/tbo-integration/`  
**Tech Stack:** Python 3.11, requests, TBO APIs  
**Team Members:** API integration specialists  
**Blockers:** None (credentials in `apicreds.txt`)  
**Dependencies:** None (can work independently)

#### Module 3A: Air API (`air-api/`)
**TODO:**
- [ ] Implement `tbo_air_client.py` (authentication, search, fare quote)
- [ ] Create `air_api_types.py` (TypedDict for request/response)
- [ ] Add retry logic and error handling
- [ ] Write unit tests with mock responses

#### Module 3B: Hotel API (`hotel-api/`)
**TODO:**
- [ ] Implement `tbo_hotel_client.py` (city list, hotel search)
- [ ] Create `hotel_api_types.py` (TypedDict for request/response)
- [ ] Add filtering logic (refundable, proximity)
- [ ] Write unit tests with mock responses

#### Module 3C: Recovery Agent (`recovery-agent/`)
**TODO:**
- [ ] Implement `tbo_recovery_agent.py` (Agent class)
- [ ] Add risk threshold logic (trigger at ≥70)
- [ ] Integrate with Gemini for explanations
- [ ] Create response formatter for frontend

**Reference Files:**
- `TBO_API_COMPLETE_TEST_RESULTS.md` - Working API endpoints
- `test_tbo_final.py` - Hotel API test examples
- `test_air_api_final.py` - Air API test examples

---

### Module 4: Data Sources
**Location:** `modules/data-sources/`  
**Tech Stack:** OpenSky Trino, OpenWeather, Gemini  
**Team Members:** Data engineers  
**Blockers:** Need API keys (OpenWeather, Gemini) - FREE tiers  
**Dependencies:** None (setup phase)

#### Module 4A: OpenSky Network (`opensky/`)
**Advantage:** FREE, no API key required! 🎉  
**Data:** Historical flights 2016-present via Trino SQL

**TODO:**
- [ ] Install trino Python package
- [ ] Implement OpenSkyClient with route delay queries
- [ ] Add IATA → ICAO airport code mapping
- [ ] Cache query results (data updated daily)

#### Module 4B: OpenWeather API (`weather/`)
**Free Tier:** 1,000 calls/day, 5-day forecast  
**Signup:** https://openweathermap.org/api (2 minutes)

**TODO:**
- [ ] Get free API key
- [ ] Implement WeatherClient with forecast endpoint
- [ ] Add weather risk scoring logic
- [ ] Cache forecasts (update every 6 hours)

#### Module 4C: Google Gemini (`gemini/`)
**Free Tier:** 1,500 requests/day  
**Signup:** https://aistudio.google.com/app/apikey (2 minutes)

**TODO:**
- [ ] Get free API key
- [ ] Implement GeminiClient for risk summaries
- [ ] Add prompt templates
- [ ] Handle rate limits gracefully

**Reference File:** See individual module README.md files

---

### Module 5: Testing & Quality
**Location:** `tests/`  
**Tech Stack:** pytest, Jest, Postman/Newman  
**Team Members:** QA engineers  
**Blockers:** Depends on Modules 1-4 completion  
**Dependencies:** All other modules

**TODO:**
- [ ] Set up pytest for Python modules
- [ ] Set up Jest for React components
- [ ] Create API test suite (Postman collection)
- [ ] Add CI/CD pipeline (GitHub Actions)

---

## 🔄 Data Flow Architecture

```
┌────────────────────────────────────────────────────────────────┐
│ MODULE 1: FRONTEND (React)                                     │
│ User Input → SearchForm → useFlightSearch() → API Call        │
└────────────────────────────────────────────────────────────────┘
                          ▼ HTTP POST
┌────────────────────────────────────────────────────────────────┐
│ MODULE 2: BACKEND (Cloud Functions)                           │
│ main.py → ChatAdvisorAgent → DataAnalystAgent → ...           │
│                              ↓                                 │
│                      RiskAssessmentAgent                       │
│                              ↓                                 │
│                      TBORecoveryAgent (if risk ≥ 70)           │
└────────────────────────────────────────────────────────────────┘
                          ▼ API Calls
┌────────────────────────────────────────────────────────────────┐
│ MODULE 3: TBO INTEGRATION                                      │
│ • Authenticate (get TokenId)                                   │
│ • Search flights (via TBO Air API)                            │
│ • Search hotels (via TBO Hotel API)                           │
└────────────────────────────────────────────────────────────────┘
                          ▼ Data Queries
┌────────────────────────────────────────────────────────────────┐
│ MODULE 4: DATA SOURCES                                         │
│ • BigQuery: Historical flight delays                          │
│ • Elasticsearch: Sentiment reviews                            │
│ • SerpAPI: Live flight availability                           │
│ • OpenWeather: Weather forecasts                              │
└────────────────────────────────────────────────────────────────┘
```

---

## 🚀 Getting Started (Team Members)

### 1. Clone the Repository
```bash
git clone https://github.com/tester248/FlightRiskRadar.git
cd FlightRiskRadar
```

### 2. Choose Your Module
Read the module documentation in `docs/modules/MODULE_X_*.md`

### 3. Set Up Development Environment
```bash
# Install dependencies for your module
cd modules/[your-module]
# Follow module-specific setup instructions
```

### 4. Create a Feature Branch
```bash
git checkout -b feature/module-X-your-feature-name
```

### 5. Work Independently
Each module is self-contained. You can develop and test locally without affecting other modules.

### 6. Submit Pull Requests
When ready, submit a PR with:
- Module name in title: `[Module 3] Implement TBO Air API client`
- Link to relevant documentation
- Unit test coverage

---

## 🔗 Module Dependencies

```mermaid
graph TD
  Module1[Module 1: Frontend] -->|API Calls| Module2[Module 2: Backend]
  Module2 -->|Agent Pipeline| Module3[Module 3: TBO Integration]
  Module2 -->|Data Queries| Module4[Module 4: Data Sources]
  Module3 -.->|Authentication| TBO[TBO APIs]
  Module4 -.->|Queries| External[External APIs]
  Module5[Module 5: Testing] -->|Tests| Module1
  Module5 -->|Tests| Module2
  Module5 -->|Tests| Module3
  Module5 -->|Tests| Module4
```

---

## 📊 Progress Tracking

| Module | Status | Owner | ETA | Blockers |
|--------|--------|-------|-----|----------|
| Module 1: Frontend | 🟡 In Progress | [Name] | Feb 28 | Waiting for backend API |
| Module 2: Backend | 🟢 Setup Complete | [Name] | Feb 27 | None |
| Module 3: TBO Integration | 🔴 Not Started | [Name] | Feb 28 | None |
| Module 4: Data Sources | 🟡 Partial | [Name] | Feb 27 | API keys needed |
| Module 5: Testing | 🔴 Not Started | [Name] | Mar 1 | Depends on 1-4 |

**Legend:**
- 🟢 Complete / Ready
- 🟡 In Progress
- 🔴 Not Started / Blocked

---

## 🛠️ Development Tools

**Required:**
- Python 3.11+ (Backend, TBO integration)
- Node.js 20+ (Frontend)
- Git (Version control)

**Recommended:**
- VS Code with extensions: Python, ESLint, Tailwind CSS IntelliSense
- Postman (API testing)
- Google Cloud SDK (Backend deployment)

**Optional:**
- Docker (Local Elasticsearch testing)
- Jupyter Notebook (Data analysis)

---

## 📞 Communication

**Daily Standups:** Share progress, blockers, and next steps  
**Slack/Discord:** `#flightriskradar-dev` channel  
**Issues:** Use GitHub Issues for bugs and feature requests  
**Wiki:** `docs/` folder for shared knowledge

---

**Next Step:** Read `TEAM_COLLABORATION.md` for detailed workflow.
