# FlightRiskRadar - Quick Reference

**Hackathon Team Quick Start** | Last Updated: Feb 26, 2026

---

## 🚀 Getting Started (New Team Members)

```bash
# 1. Clone repository
git clone https://github.com/tester248/FlightRiskRadar.git
cd FlightRiskRadar

# 2. Run setup
bash .dev-setup/install-dependencies.sh

# 3. Configure environment
cp .env.example .env
# Edit .env with your API keys

# 4. Verify setup
python verify_data_sources.py

# 5. Choose your module and start coding!
```

---

## 📂 Where to Find Things

| What | Where | Description |
|------|-------|-------------|
| **Project Overview** | `README.md` | Full architecture, TBO PS alignment |
| **Workspace Structure** | `PROJECT_STRUCTURE.md` | Module organization, ownership |
| **Team Workflow** | `TEAM_COLLABORATION.md` | Git workflow, code standards |
| **Frontend Code** | `modules/frontend/` | React app (migrate from `prototype/flightriskr/`) |
| **Backend Code** | `modules/backend/` | Cloud Functions (migrate from `prototype/flightriskradar-main/`) |
| **TBO Integration** | `modules/tbo-integration/` | Air API, Hotel API, Recovery Agent |
| **Data Setup** | `docs/modules/MODULE_4_DATA_SOURCES.md` | BigQuery, Elasticsearch, APIs |
| **API Credentials** | `apicreds.txt` | TBO Hotel & Air API credentials |
| **Test Results** | `TBO_API_COMPLETE_TEST_RESULTS.md` | Proven working endpoints |
| **API Tests** | `test_tbo_final.py`, `test_air_api_final.py` | Example API calls |

---

## 🎯 Module Summary

| Module | Tech | Status | Owner |
|--------|------|--------|-------|
| **Module 1: Frontend** | React 18, TypeScript, Next.js | 🟡 Needs migration | [Name] |
| **Module 2: Backend** | Python, Cloud Functions, ADK | 🟡 Needs TBO integration | [Name] |
| **Module 3: TBO Integration** | Python, TBO APIs | 🔴 Not started | [Name] |
| **Module 4: Data Sources** | BigQuery, Elasticsearch | 🟡 Needs config | [Name] |
| **Module 5: Testing** | pytest, Jest | 🔴 Not started | [Name] |

---

## 🔑 Key API Endpoints (Already Working!)

### TBO Air API ✅
```bash
# Auth URL
http://Sharedapi.tektravels.com/SharedData.svc/rest/Authenticate

# Search URL
http://api.tektravels.com/BookingEngineService_Air/AirService.svc/rest/Search

# Test: 270 flights found DXB→DEL
```

### TBO Hotel API ✅
```bash
# Base URL
http://api.tbotechnology.in/TBOHolidays_HotelAPI

# Endpoints: /CityList, /TBOHotelCodeList, /Search
# Auth: Basic (username: hackathontest, password: Hac@98147521)

# Test: 2,845 hotels in Dubai
```

---

## 📊 Data Sources (All Verified)

| Source | Purpose | Status | Setup Required |
|--------|---------|--------|----------------|
| **BigQuery** | Historical flights (2009-2018) | ✅ Data exists | GCP auth |
| **Elasticsearch** | Sentiment reviews (2,286) | ✅ Data exists | API key |
| **SerpAPI** | Live flight search | ⚠️ Need API key | Sign up |
| **OpenWeather** | Weather forecasts | ⚠️ Need API key | Sign up |
| **Gemini AI** | Text generation | ⚠️ Need API key | AI Studio |
| **TBO APIs** | Flights & hotels | ✅ Credentials ready | None |

---

## 🔧 Common Commands

### Python (Backend/TBO)
```bash
# Activate virtual environment
source .venv/bin/activate

# Run tests
pytest tests/unit/ -v

# Test TBO APIs
python test_tbo_final.py
python test_air_api_final.py

# Lint code
ruff check modules/

# Type check
mypy modules/
```

### Node.js (Frontend)
```bash
# Start dev server
cd prototype/flightriskr
npm run dev
# Open http://localhost:3000

# Run tests
npm test

# Build for production
npm run build

# Lint
npm run lint
```

### Git Workflow
```bash
# Create feature branch
git checkout -b feature/module-X-your-feature

# Commit changes
git add .
git commit -m "[Module X] Your change description"

# Push to GitHub
git push origin feature/module-X-your-feature

# Create PR on GitHub
```

---

## 🐛 Troubleshooting

### "ImportError: No module named 'google'"
```bash
source .venv/bin/activate
pip install google-cloud-bigquery google-generativeai
```

### "TBO API returns 401"
Check credentials in `apicreds.txt`. Make sure you're using:
- Hotel API: Basic Auth with `hackathontest:Hac@98147521`
- Air API: Token from `/Authenticate` endpoint

### "BigQuery permission denied"
```bash
gcloud auth application-default login
gcloud config set project your-gcp-project-id
```

### "Frontend can't connect to backend"
Check CORS settings in Cloud Functions and verify the API URL in frontend

### "npm ERR! code ENOENT"
```bash
cd prototype/flightriskr
npm install
```

---

## 📞 Getting Help

**Order of Operations:**
1. Check this file (QUICK_START.md)
2. Check module README in `docs/modules/`
3. Search GitHub Issues
4. Ask in team chat
5. Create new GitHub Issue with details

**File a Bug:**
```bash
# Template
Title: [Module X] Brief description
Body:
- What you were trying to do
- What happened instead
- Error messages/logs
- Your environment (OS, Python version, etc.)
```

---

## ✅ Module-Specific Checklists

### Frontend Developer (Module 1)
- [ ] Node.js 20+ installed
- [ ] Clone repo and run `npm install` in `prototype/flightriskr`
- [ ] Start dev server with `npm run dev`
- [ ] Read `docs/modules/MODULE_1_FRONTEND.md`
- [ ] Update API endpoints to call Module 2
- [ ] Add TBO recovery UI components
- [ ] Test with mock data first

### Backend Developer (Module 2)
- [ ] Python 3.11+ installed
- [ ] Google Cloud SDK installed
- [ ] Run `gcloud auth application-default login`
- [ ] Activate venv: `source .venv/bin/activate`
- [ ] Read existing agent code in `prototype/flightriskradar-main/cloud-functions`
- [ ] Integrate Module 3 (TBO Recovery Agent)
- [ ] Test locally before deploying

### TBO Integration (Module 3)
- [ ] Python 3.11+ installed
- [ ] Read `apicreds.txt` for credentials
- [ ] Read `TBO_API_COMPLETE_TEST_RESULTS.md`
- [ ] Run `python test_tbo_final.py` to verify APIs
- [ ] Implement air-api client
- [ ] Implement hotel-api client
- [ ] Create recovery-agent

### Data Engineer (Module 4)
- [ ] Google Cloud SDK installed
- [ ] Read `docs/modules/MODULE_4_DATA_SOURCES.md`
- [ ] Get API keys for SerpAPI, OpenWeather, Gemini
- [ ] Run `python verify_data_sources.py`
- [ ] Document any setup issues
- [ ] Create Python client wrappers

### QA Engineer (Module 5)
- [ ] pytest installed
- [ ] Read other modules' code
- [ ] Write unit tests for each module
- [ ] Create integration test suite
- [ ] Set up CI/CD pipeline

---

## 🎯 Today's Focus

**Priority Order for Hackathon:**
1. **Module 3** (TBO Integration) - No blockers, can start immediately
2. **Module 4** (Data Sources) - Setup and configuration
3. **Module 2** (Backend) - Integrate Module 3
4. **Module 1** (Frontend) - Add TBO recovery UI
5. **Module 5** (Testing) - After 1-4 complete

**Goal:** Working end-to-end flow by end of week!

---

## 📅 Milestone Dates

- **Feb 26:** Workspace organized, modules defined
- **Feb 28:** Core features complete (Modules 1-3)
- **Mar 1:** Integration complete, end-to-end working
- **Mar 2:** Testing and bug fixes
- **Mar 3:** Demo prep, polish
- **Mar 4:** Final submission

---

**Remember:** This is a team effort. Communicate early and often! 🚀

For detailed information, read:
- `PROJECT_STRUCTURE.md` - Full workspace organization
- `TEAM_COLLABORATION.md` - Detailed workflow guide
- `README.md` - Complete project documentation
