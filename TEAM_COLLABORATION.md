# Team Collaboration Guide

**FlightRiskRadar Hackathon Team Workflow**  
**Last Updated:** February 26, 2026

---

## 🎯 Team Structure & Roles

### Core Team (Recommended: 4-6 people)

| Role | Module Ownership | Primary Responsibilities | Skills Required |
|------|-----------------|------------------------|-----------------|
| **Frontend Developer** | Module 1 | React UI, user interactions, API integration | React, TypeScript, Tailwind CSS |
| **Backend Developer** | Module 2 | Cloud Functions, ADK agents, orchestration | Python, GCP, AI/ML |
| **Integration Engineer** | Module 3 | TBO API wrappers, recovery agent | Python, REST APIs, error handling |
| **Data Engineer** | Module 4 | BigQuery, Elasticsearch, API configuration | SQL, data modeling, APIs |
| **QA Engineer** | Module 5 | Testing, quality assurance, CI/CD | pytest, Jest, automation |
| **Tech Lead** | All Modules | Architecture, coordination, code review | Full-stack, leadership |

---

## 🚀 Quick Start for New Team Members

### Day 1: Onboarding

1. **Read Core Documentation**
   - [ ] Main README.md (project overview)
   - [ ] PROJECT_STRUCTURE.md (workspace organization)
   - [ ] This file (TEAM_COLLABORATION.md)

2. **Set Up Local Environment**
   ```bash
   # Clone repository
   git clone https://github.com/tester248/FlightRiskRadar.git
   cd FlightRiskRadar
   
   # Run setup script (installs dependencies)
   bash .dev-setup/install-dependencies.sh
   
   # Configure environment variables
   bash .dev-setup/setup-env-vars.sh
   ```

3. **Choose Your Module**
   - Read your module's documentation in `docs/modules/MODULE_X_*.md`
   - Check current progress in PROJECT_STRUCTURE.md
   - Reach out to module owner if one is assigned

4. **Create Your Feature Branch**
   ```bash
   git checkout -b feature/module-X-your-name-your-feature
   # Example: feature/module-3-john-tbo-air-client
   ```

5. **Set Up Your Development Environment**
   Follow module-specific setup instructions in your module's README

---

## 🔄 Development Workflow

### Branch Strategy

```
main (protected)
  ├── develop (integration branch)
  │   ├── feature/module-1-frontend-search-ui
  │   ├── feature/module-2-backend-weather-agent
  │   ├── feature/module-3-tbo-air-client
  │   ├── feature/module-4-bigquery-setup
  │   └── feature/module-5-api-tests
  └── hotfix/critical-bug-fix
```

**Branch Naming Convention:**
- Features: `feature/module-X-short-description`
- Bugfixes: `bugfix/module-X-issue-description`
- Hotfixes: `hotfix/critical-issue-description`
- Experiments: `experiment/your-name-idea-name`

### Commit Message Format

```
[Module X] Short description (max 50 chars)

Detailed explanation of what changed and why (if needed).
Include references to issues, design docs, or relevant context.

Closes #123
```

**Examples:**
```
[Module 3] Implement TBO Air API authentication

Added token-based authentication with automatic refresh.
Handles 401 errors and retries with new token.

Refs: TBO_API_COMPLETE_TEST_RESULTS.md
```

```
[Module 1] Add loading skeleton for flight cards

Improved UX during API calls with animated placeholders.
Uses existing SkeletonCard component.
```

---

## 👥 Parallel Development Strategy

### Module Independence

Each module can be developed **simultaneously** without blocking others:

| Module | Can Start Immediately | Needs Before Testing |
|--------|----------------------|---------------------|
| Module 1 (Frontend) | ✅ Yes (use mock data) | Module 2 API endpoints |
| Module 2 (Backend) | ✅ Yes (7 agents exist) | Module 3, 4 for full flow |
| Module 3 (TBO Integration) | ✅ Yes (APIs tested) | None (unit tests only) |
| Module 4 (Data Sources) | ✅ Yes (config only) | API keys, credentials |
| Module 5 (Testing) | ⚠️ After Module 1-4 | All modules |

### Communication Protocols

**Daily Standup (15 min)**
- What did you complete yesterday?
- What are you working on today?
- Any blockers or dependencies?

**Module Sync (Twice per week)**
- Module owners meet to discuss integration points
- Review API contracts, data formats
- Coordinate on shared types/utilities

**Code Review SLA**
- Reviewer assigned within 4 hours
- Initial feedback within 8 hours
- Approval/merge within 24 hours

---

## 🧪 Testing Strategy

### Unit Tests (Per Module)
- **Module 1 (Frontend):** Jest + React Testing Library
- **Module 2 (Backend):** pytest with mocks
- **Module 3 (TBO Integration):** pytest with mock API responses
- **Module 4 (Data Sources):** pytest with test datasets

**Requirements:**
- Minimum 70% code coverage per module
- All critical paths tested
- Edge cases documented

### Integration Tests (Cross-Module)
```bash
# Located in tests/integration/
# Run after modules are merged to develop branch

pytest tests/integration/test_end_to_end_flow.py
```

**Scenarios:**
1. User searches flight → Backend processes → TBO recovery triggered
2. High-risk flight → Hotel API called → Results returned
3. Weather API down → Graceful degradation → Partial results shown

### API Tests (External Dependencies)
```bash
# Located in tests/api/
# Validate external API contracts

pytest tests/api/test_tbo_apis.py
pytest tests/api/test_weather_api.py
```

---

## 📦 Module Integration Points

### 1. Frontend ↔ Backend

**API Contract:** `/api/flight-risk-analysis`

**Request:**
```json
{
  "query": "Is my layover in Chicago safe in winter?",
  "mode": "conversational"
}
```

**Response:**
```json
{
  "risk_assessment": {
    "score": 72,
    "level": "high",
    "factors": [...]
  },
  "weather_analysis": {...},
  "tbo_recovery": {
    "hotels": [...],
    "alternative_flights": [...]
  }
}
```

**Owner:** Module 2 (defines), Module 1 (consumes)  
**Documentation:** `docs/api/flight-risk-analysis-endpoint.md`

### 2. Backend ↔ TBO Integration

**Interface:** Python function calls

```python
# Module 2 calls Module 3
from tbo_integration.recovery_agent import TBORecoveryAgent

agent = TBORecoveryAgent()
recovery_options = agent.analyze_recovery(
    flight_data=flight_analysis,
    risk_score=72
)
```

**Owner:** Module 3 (implements), Module 2 (calls)  
**Documentation:** `modules/tbo-integration/recovery-agent/README.md`

### 3. Backend ↔ Data Sources

**Interface:** Python client classes

```python
# Module 2 calls Module 4
from data_sources.bigquery import BigQueryClient
from data_sources.elasticsearch import ElasticsearchClient

bq = BigQueryClient()
historical_data = bq.get_flight_performance(airline="AA", route="ORD-DFW")

es = ElasticsearchClient()
reviews = es.search_sentiment(airport="ORD", query="security lines")
```

**Owner:** Module 4 (implements), Module 2 (calls)  
**Documentation:** `modules/data-sources/README.md`

---

## 🔐 Environment Variables & Secrets

### Shared Secrets (Managed by Tech Lead)

**Location:** `.env` (local dev), Google Secret Manager (production)

```bash
# TBO APIs
TBO_HOTEL_API_URL=http://api.tbotechnology.in/TBOHolidays_HotelAPI
TBO_HOTEL_USERNAME=hackathontest
TBO_HOTEL_PASSWORD=Hac@98147521

TBO_AIR_API_AUTH_URL=http://Sharedapi.tektravels.com/SharedData.svc/rest/Authenticate
TBO_AIR_API_BASE_URL=http://api.tektravels.com/BookingEngineService_Air/AirService.svc/rest
TBO_AIR_CLIENT_ID=ApiIntegrationNew
TBO_AIR_USERNAME=Hackathon
TBO_AIR_PASSWORD=Hackathon@1234

# Google Cloud
GOOGLE_CLOUD_PROJECT=your-project-id
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json

# Data Sources
BIGQUERY_DATASET=airline_data
ELASTICSEARCH_URL=https://your-elasticsearch-url
ELASTICSEARCH_API_KEY=your-api-key
SERPAPI_API_KEY=your-serpapi-key
OPENWEATHER_API_KEY=your-openweather-key
GOOGLE_API_KEY=your-gemini-api-key
```

**Security:**
- Never commit `.env` files to Git
- Use `.env.example` for templates
- Rotate credentials after hackathon

---

## 🐛 Debugging & Troubleshooting

### Common Issues

**Issue:** "TBO API returns 401 Unauthorized"
- **Solution:** Check credentials in `apicreds.txt`, verify base URLs
- **Owner:** Module 3

**Issue:** "BigQuery query fails with permission denied"
- **Solution:** Run `gcloud auth application-default login`
- **Owner:** Module 4

**Issue:** "Frontend can't connect to backend"
- **Solution:** Check CORS settings, verify Cloud Function URL
- **Owner:** Module 1 + 2

**Issue:** "Elasticsearch connection timeout"
- **Solution:** Verify `ELASTICSEARCH_URL` and `ELASTICSEARCH_API_KEY`
- **Owner:** Module 4

### Debug Logs

**Backend (Cloud Functions):**
```bash
# View real-time logs
gcloud functions logs read flight-risk-analysis --limit=50 --format=json
```

**Frontend (Next.js):**
```bash
# Check browser console and Next.js terminal for errors
npm run dev
```

**TBO Integration:**
```bash
# Enable debug logging
export TBO_DEBUG=1
python -m pytest tests/api/test_tbo_apis.py -v
```

---

## 📊 Progress Tracking

### GitHub Project Board

**Columns:**
1. **Backlog:** All features/tasks
2. **In Progress:** Currently being worked on
3. **Code Review:** Awaiting PR approval
4. **Testing:** Integration testing phase
5. **Done:** Merged to develop branch

**Labels:**
- `module-1` / `module-2` / `module-3` / `module-4` / `module-5`
- `priority-high` / `priority-medium` / `priority-low`
- `bug` / `enhancement` / `documentation`
- `blocked` / `needs-review`

### Milestones

| Milestone | Date | Description |
|-----------|------|-------------|
| **M1: Module Setup** | Feb 26 | All module folders created, dependencies installed |
| **M2: Core Features** | Feb 28 | Module 1-3 basic functionality complete |
| **M3: Integration** | Mar 1 | All modules integrated, end-to-end flow working |
| **M4: Testing & Polish** | Mar 2 | 70%+ test coverage, bug fixes |
| **M5: Demo Prep** | Mar 3 | Demo script, presentation slides |
| **M6: Submission** | Mar 4 | Final submission to TBO Hackathon |

---

## 🎨 Code Style & Standards

### Python (Modules 2, 3, 4)

**Style Guide:** PEP 8

```python
# Use type hints
def search_flights(origin: str, destination: str) -> list[Flight]:
    pass

# Docstrings for public functions
def compute_risk(flight: Flight) -> int:
    """
    Calculate risk score for a flight.
    
    Args:
        flight: Flight object with route and schedule data
        
    Returns:
        Risk score from 0-100
    """
    pass

# Named constants
MAX_RISK_SCORE = 100
HIGH_RISK_THRESHOLD = 70
```

**Linter:** `ruff` (faster than flake8)

### TypeScript (Module 1)

**Style Guide:** Airbnb TypeScript

```typescript
// Use explicit types
interface FlightSearchParams {
  origin: string;
  destination: string;
  date: string;
}

// Use descriptive names
const searchFlights = async (params: FlightSearchParams): Promise<Flight[]> => {
  // ...
};

// Avoid 'any' - use unknown or specific types
const handleError = (error: unknown): void => {
  if (error instanceof Error) {
    console.error(error.message);
  }
};
```

**Linter:** ESLint with TypeScript plugin

---

## 🚢 Deployment Strategy

### Development Environment (Local)
- All modules run on `localhost`
- Use mock data for external dependencies
- No deployment needed

### Staging Environment (GCP)
- Backend: Cloud Functions deployed to `staging` project
- Frontend: Vercel preview deployment
- Real APIs enabled with test credentials

### Production Environment (Demo Day)
- Backend: Cloud Functions in main project
- Frontend: Vercel production deployment
- Full monitoring and logging enabled

**Deployment Checklist:**
- [ ] All environment variables set
- [ ] API keys validated
- [ ] Cloud Function memory limits configured
- [ ] CORS headers set correctly
- [ ] Error handling tested
- [ ] Demo script rehearsed

---

## 📞 Getting Help

**Stuck on something?**
1. Check module-specific README in `docs/modules/`
2. Search existing GitHub Issues
3. Ask in team chat with `@module-owner`
4. Create a GitHub Issue with:
   - Module name
   - What you tried
   - Error messages/logs
   - Environment details

**Emergency Contact:**
- Tech Lead: [Contact]
- TBO API Support: [Link to support docs]

---

## ✅ Pre-Merge Checklist

Before submitting a Pull Request:

- [ ] Code follows style guide (linter passes)
- [ ] Unit tests written and passing
- [ ] Documentation updated (README, docstrings)
- [ ] No hardcoded secrets or API keys
- [ ] PR description explains what and why
- [ ] Linked to relevant GitHub Issue
- [ ] Requested review from module owner

---

**Remember:** We're building this together as a team. Communication is key! 🚀
