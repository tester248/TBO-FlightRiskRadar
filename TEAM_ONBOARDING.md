# Team Onboarding Guide - FlightRiskRadar

**Welcome to the team!** 🚀  
This guide will get you up and running in 15 minutes.

---

## 🎯 Project Overview

**Goal:** Build a flight risk analysis tool with hotel recovery recommendations  
**Timeline:** 2 days (Feb 26-28, 2026)  
**Tech Stack:** FastAPI backend + Next.js frontend + TBO APIs

---

## 📥 Getting Started (15 minutes)

### 1. Clone Repository
```bash
git clone https://github.com/tester248/FlightRiskRadar.git
cd FlightRiskRadar
```

### 2. Get API Keys (5 minutes)
You need **2 FREE API keys**:

**a) OpenWeather API** (1,000 calls/day)
1. Go to https://openweathermap.org/api
2. Click "Sign Up" → Create free account
3. Go to "API keys" section
4. Copy your API key

**b) Groq AI API** (14,400 requests/day!)
1. Go to https://console.groq.com/keys
2. Sign up with email or GitHub
3. Click "Create API Key"
4. Copy your API key

### 3. Setup Environment
```bash
# Copy environment template
cp .env.example .env

# Edit .env and add your keys:
# OPENWEATHER_API_KEY=your_openweather_key_here
# GROQ_API_KEY=your_groq_key_here
# TBO credentials already filled in!
```

### 4. Choose Your Module

Pick ONE module to work on (see Work Division below):

**Backend Developer:**
```bash
cd modules/backend
python3 -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install fastapi uvicorn httpx pydantic python-dotenv groq trino

# Start coding - follow modules/backend/README.md
```

**Frontend Developer:**
```bash
cd modules/frontend
npm install
npm run dev

# Start coding - follow modules/frontend/README.md
```

**Data Engineer:**
```bash
cd modules/data-sources/opensky  # or weather/groq
python3 -m venv venv
source venv/bin/activate
pip install trino httpx python-dotenv groq

# Start coding - follow module README.md
```

---

## 👥 Work Division (3 developers recommended)

### Developer 1: Backend Core (Priority 1)
**Module:** `modules/backend/`  
**Time:** 8-12 hours  
**Tasks:**
- [ ] Create FastAPI app (`main.py`)
- [ ] Add `/health` and `/search` endpoints
- [ ] Integrate TBO Air API client
- [ ] Implement risk scoring algorithm
- [ ] Add hotel recovery logic

**Start here:** [modules/backend/README.md](modules/backend/README.md)

### Developer 2: Frontend UI (Priority 2)
**Module:** `modules/frontend/`  
**Time:** 6-8 hours  
**Tasks:**
- [ ] Set up Next.js with Tailwind
- [ ] Create flight search form
- [ ] Display search results with risk scores
- [ ] Add hotel recovery panel
- [ ] Handle loading states and errors

**Start here:** [modules/frontend/README.md](modules/frontend/README.md)

### Developer 3: Data Sources (Priority 3)
**Module:** `modules/data-sources/`  
**Time:** 6-8 hours  
**Tasks:**
- [ ] Implement OpenSky historical data client
- [ ] Implement OpenWeather forecast client
- [ ] Implement Groq AI client for summaries
- [ ] Test all data connections
- [ ] Help backend integrate data sources

**Start here:** [modules/data-sources/opensky/README.md](modules/data-sources/opensky/README.md)

---

## 📂 Key Documentation

**Read these in order:**

1. **[WORKSPACE_SUMMARY.md](WORKSPACE_SUMMARY.md)** - Complete overview, start here!
2. **[QUICKSTART_2DAY.md](QUICKSTART_2DAY.md)** - Hour-by-hour development plan
3. **Your module's README.md** - Specific implementation guide
4. **[DATA_SOURCES_UPDATED.md](DATA_SOURCES_UPDATED.md)** - Data architecture reference
5. **[TBO_API_COMPLETE_TEST_RESULTS.md](TBO_API_COMPLETE_TEST_RESULTS.md)** - API test results

---

## 🔄 Git Workflow

### Daily Workflow
```bash
# 1. Pull latest changes
git pull origin main

# 2. Create your branch
git checkout -b feature/backend-search-endpoint
# Or: feature/frontend-search-form
# Or: feature/opensky-client

# 3. Work on your module
# Make changes, test locally

# 4. Commit frequently
git add .
git commit -m "feat(backend): implement /search endpoint"

# 5. Push your branch
git push origin feature/backend-search-endpoint

# 6. Create Pull Request on GitHub
# Go to https://github.com/tester248/FlightRiskRadar
# Click "Compare & pull request"
```

### Branch Naming Convention
- `feature/backend-*` - Backend work
- `feature/frontend-*` - Frontend work
- `feature/data-*` - Data sources work
- `fix/*` - Bug fixes
- `docs/*` - Documentation updates

### Commit Message Format
```
feat(module): add new feature
fix(module): fix bug
docs(module): update documentation
test(module): add tests

Examples:
feat(backend): implement TBO Air API integration
feat(frontend): add risk score visualization
fix(backend): handle TBO authentication errors
docs(data): add OpenSky query examples
```

---

## 📞 Team Communication

### Daily Standup (5 minutes)
Share in your team chat:
```
✅ Yesterday: Implemented /search endpoint
🎯 Today: Add risk scoring algorithm
❌ Blockers: Need OpenWeather API key
```

### Coordination Points

**Backend ↔ Frontend:**
- Backend: Define API response schema first
- Frontend: Use mock data until backend ready
- Meeting point: `/search` endpoint contract

**Backend ↔ Data Sources:**
- Data: Create client classes with clear interfaces
- Backend: Import and use data clients
- Meeting point: Function signatures in module READMEs

---

## 🧪 Testing Your Work

### Backend Testing
```bash
cd modules/backend
source venv/bin/activate

# Start server
uvicorn main:app --reload --port 8000

# Test in another terminal
curl http://localhost:8000/health

curl -X POST http://localhost:8000/search \
  -H "Content-Type: application/json" \
  -d '{
    "origin": "DXB",
    "destination": "DEL",
    "date": "2026-03-15",
    "passengers": 1
  }'
```

### Frontend Testing
```bash
cd modules/frontend
npm run dev
# Open http://localhost:3000
```

### Integration Testing
```bash
# Terminal 1: Start backend
cd modules/backend && uvicorn main:app --reload --port 8000

# Terminal 2: Start frontend
cd modules/frontend && npm run dev

# Test full flow: Search form → API → Results display
```

---

## 🐛 Common Issues & Solutions

### "TBO 401 Unauthorized"
**Problem:** TBO API credentials incorrect  
**Solution:**
```bash
# Check .env has correct credentials (no spaces!)
TBO_AIR_USERNAME=Hackathon
TBO_AIR_PASSWORD=Hackathon@1234
```

### "Port 8000 already in use"
**Problem:** Backend already running  
**Solution:**
```bash
lsof -ti:8000 | xargs kill -9
# Or use different port: uvicorn main:app --port 8001
```

### "Module not found" (Python)
**Problem:** Virtual environment not activated  
**Solution:**
```bash
source venv/bin/activate  # Must run in every new terminal
```

### "CORS error" (Frontend → Backend)
**Problem:** Backend not allowing frontend requests  
**Solution:**
```python
# Add to backend main.py
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)
```

### "API key not found"
**Problem:** .env file not loaded  
**Solution:**
```bash
# Make sure .env is in correct directory
ls -la .env

# Python: Load with python-dotenv
from dotenv import load_dotenv
load_dotenv()

# Next.js: Prefix with NEXT_PUBLIC_
NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

## 📊 Progress Tracking

Use this checklist to track team progress:

### Day 1 (Feb 26) ✅
- [ ] All team members cloned repo
- [ ] All team members got API keys
- [ ] Backend: Basic FastAPI structure
- [ ] Backend: TBO Air client implemented
- [ ] Backend: `/search` endpoint working
- [ ] Frontend: Next.js setup complete
- [ ] Frontend: Search form created
- [ ] Data: OpenSky client started

### Day 2 (Feb 27) 🎯
- [ ] Backend: Risk scoring algorithm
- [ ] Backend: Hotel recovery integration
- [ ] Backend: Groq AI summaries
- [ ] Frontend: Results display with risk scores
- [ ] Frontend: Hotel recovery UI
- [ ] Data: All data clients complete
- [ ] Integration: End-to-end flow working

### Day 3 (Feb 28) 🚀
- [ ] Bug fixes
- [ ] UI polish
- [ ] Testing
- [ ] Demo preparation
- [ ] Deployment (optional)

---

## 🚀 Quick Commands Cheat Sheet

```bash
# Git
git pull origin main              # Get latest changes
git checkout -b feature/my-work   # Create branch
git add .                         # Stage changes
git commit -m "feat: message"     # Commit
git push origin feature/my-work   # Push branch

# Backend
cd modules/backend
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Frontend
cd modules/frontend
npm install
npm run dev

# Check what's running
lsof -ti:8000  # Backend port
lsof -ti:3000  # Frontend port
```

---

## 💡 Tips for Success

1. **Read your module's README first** - Complete implementation guide with examples
2. **Start simple** - Get basic structure working before adding features
3. **Test frequently** - Don't wait until everything is done
4. **Commit often** - Small commits are easier to review and debug
5. **Ask for help** - Share code snippets, error messages in team chat
6. **Use mock data** - Frontend can work independently with mock API responses
7. **Check dependencies** - Backend needs data sources, frontend needs backend API

---

## 🎯 Definition of Done

Your module is "done" when:

- [ ] Code works locally without errors
- [ ] Follows the structure in module README
- [ ] Environment variables documented
- [ ] Basic error handling added
- [ ] Tested with sample data
- [ ] Committed to your branch
- [ ] Pull request created

---

## 🆘 Getting Help

**Problems with your module?**
1. Check your module's README.md (has troubleshooting section)
2. Check WORKSPACE_SUMMARY.md (common issues section)
3. Search error message in project docs
4. Ask in team chat with code snippet and error

**Questions about architecture?**
- Read PROJECT_STRUCTURE.md
- Read DATA_SOURCES_UPDATED.md
- Check module README files

**Need example code?**
- All module READMEs have complete code examples
- Reference: TBO_API_COMPLETE_TEST_RESULTS.md (working API calls)

---

## ✨ You're Ready!

1. Clone the repo
2. Get your 2 API keys (5 min)
3. Pick your module
4. Read module README
5. Start coding!

**Goal:** Working MVP by end of Day 2 🎯

Good luck! 🚀
