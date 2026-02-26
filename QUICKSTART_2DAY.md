# FlightRiskRadar - Quick Start (2-Day Build)

**Timeline:** Feb 26-28, 2026  
**Strategy:** Build locally, deploy if time permits  
**Goal:** Working MVP with core risk analysis features

---

## ⚡ Fast Setup (15 minutes)

### 1. Clone & Setup Environment
```bash
cd /workspaces/FlightRiskRadar

# Copy environment template
cp .env.example .env

# Edit .env - Only 2 API keys needed:
# - GROQ_API_KEY (get from https://console.groq.com/keys)
# - OPENWEATHER_API_KEY (get from https://openweathermap.org/api)
# TBO credentials already filled in!
```

### 2. Backend Setup (5 min)
```bash
cd modules/backend
python3 -m venv venv
source venv/bin/activate
pip install fastapi uvicorn httpx pydantic python-dotenv groq trino

# Start backend
uvicorn main:app --reload --port 8000
# API: http://localhost:8000
# Docs: http://localhost:8000/docs
```

### 3. Frontend Setup (5 min)
```bash
cd modules/frontend
npm install
npm run dev
# UI: http://localhost:3000
```

### 4. Test It Works
```bash
# Test backend
curl http://localhost:8000/health

# Test flight search
curl -X POST http://localhost:8000/search \
  -H "Content-Type: application/json" \
  -d '{"origin":"DXB","destination":"DEL","date":"2026-03-15","passengers":1}'
```

---

## 📋 2-Day Development Plan

### Day 1 (Feb 26) - Core Functionality
**Morning (4 hours):**
- ✅ Workspace cleanup (DONE)
- ✅ Module structure created (DONE)
- [ ] Backend: Implement TBO Air API client
- [ ] Backend: Create /search endpoint
- [ ] Test TBO integration (should return 270 flights DXB→DEL)

**Afternoon (4 hours):**
- [ ] Backend: Add OpenSky historical data client
- [ ] Backend: Add OpenWeather forecast client
- [ ] Backend: Implement basic risk scoring algorithm
- [ ] Test risk calculation with sample data

**Evening (2 hours):**
- [ ] Frontend: Set up Next.js with API integration
- [ ] Frontend: Create flight search form
- [ ] Test end-to-end flow (search → backend → results)

### Day 2 (Feb 27) - Polish & Features
**Morning (4 hours):**
- [ ] Backend: Add hotel recovery recommendations (TBO Hotel API)
- [ ] Backend: Integrate Gemini for risk summaries
- [ ] Frontend: Display risk scores with visualizations
- [ ] Frontend: Add hotel recovery UI

**Afternoon (4 hours):**
- [ ] Testing: Test all API endpoints
- [ ] Testing: Test with different routes (DXB-BOM, DEL-BLR)
- [ ] UI: Polish styling, loading states, error handling
- [ ] Documentation: Update README with demo instructions

**Evening (2 hours):**
- [ ] Deploy backend to GCP Cloud Run (if time permits)
- [ ] Deploy frontend to Vercel (if time permits)
- [ ] Prepare demo environment
- [ ] Record demo video

### Day 3 (Feb 28) - Buffer & Presentation
**Morning (2 hours):**
- [ ] Bug fixes from testing
- [ ] Performance optimization
- [ ] Add analytics/logging

**Afternoon:**
- [ ] Final testing
- [ ] Prepare presentation
- [ ] Demo walkthrough

---

## 🎯 MVP Feature Checklist

### Must Have (Critical Path)
- [x] TBO Air API integration (✅ Tested, working)
- [x] TBO Hotel API integration (✅ Tested, working)
- [ ] Flight search endpoint (`POST /search`)
- [ ] Basic risk scoring (0-100 scale)
- [ ] Frontend flight search form
- [ ] Display results with risk scores
- [ ] Hotel recovery recommendations when risk > 70%

### Should Have (If Time Permits)
- [ ] OpenSky historical data integration
- [ ] OpenWeather forecast integration
- [ ] Gemini AI risk summaries
- [ ] Responsive mobile UI
- [ ] Loading states & error handling

### Nice to Have (Stretch Goals)
- [ ] Flight alternatives comparison
- [ ] Real-time weather alerts
- [ ] Booking links to TBO
- [ ] Save search history
- [ ] Export results to PDF

---

## 🛠 Tech Stack (Simplified)

### Backend
- **Framework**: FastAPI (Python 3.11)
- **Deployment**: Local first, GCP Cloud Run optional
- **APIs**: TBO Air, TBO Hotel, OpenWeather, Groq AI
- **Data**: OpenSky Network (free Trino SQL)

### Frontend
- **Framework**: Next.js 16 + React 19
- **Deployment**: Local first, Vercel optional
- **Styling**: Tailwind CSS
- **Charts**: Recharts

### Data Sources
1. **TBO Air API** - Real-time flights (✅ Working)
2. **TBO Hotel API** - Recovery hotels (✅ Working)
3. **OpenSky Network** - Historical data (FREE!)
4. **OpenWeather** - Forecasts (1,000 free/day)
5. **Groq AI** - AI summaries (14,400 free/day, 10x Gemini!)

**Why no BigQuery/Elasticsearch?**
- Too slow to set up in 2 days
- OpenSky provides similar historical data via Trino
- Focus on working MVP over perfect data

**Why no SerpAPI?**
- TBO Air API already provides real-time flights
- No need for additional flight search API
- Save API quota for weather + AI

**Why Groq instead of Gemini?**
- 14,400 requests/day vs Gemini's 1,500 (10x more!)
- Ultra-fast inference (<1 second)
- OpenAI-compatible API

---

## 📦 Module Dependencies

```
Frontend (Next.js)
    ↓ HTTP requests
Backend (FastAPI)
    ↓ calls
TBO Integration (Python clients)
    ↓ queries
Data Sources (OpenSky, Weather, Gemini)
```

**Independent modules:**
- TBO Air API client (can work standalone)
- TBO Hotel API client (can work standalone)
- OpenSky client (can work standalone)
- Weather client (can work standalone)

**Critical path:**
1. TBO Air client → Backend search endpoint → Frontend UI
2. Risk scoring → Hotel recovery → Frontend display

---

## 🚀 Quick Commands

### Backend Development
```bash
# Start backend
cd modules/backend
source venv/bin/activate
uvicorn main:app --reload --port 8000

# Test TBO authentication
python -c "from services.tbo_air_client import TBOAirClient; import asyncio; client = TBOAirClient(); print(asyncio.run(client.authenticate()))"

# Test flight search
curl -X POST http://localhost:8000/search \
  -H "Content-Type: application/json" \
  -d '{"origin":"DXB","destination":"DEL","date":"2026-03-15","passengers":1}'
```

### Frontend Development
```bash
# Start frontend
cd modules/frontend
npm run dev

# Build for production
npm run build
npm run start
```

### Quick Tests
```bash
# Test OpenSky connection
cd modules/data-sources/opensky
python -c "import trino; conn = trino.dbapi.connect(host='trino.opensky-network.org', port=443, http_scheme='https'); print('✓ OpenSky connected')"

# Test OpenWeather
curl "https://api.openweathermap.org/data/2.5/forecast?q=Dubai&appid=$OPENWEATHER_API_KEY"
```

---

## 🐛 Common Issues

### Backend Issues
**Port 8000 in use:**
```bash
lsof -ti:8000 | xargs kill -9
```

**TBO 401 error:**
- Check `.env` has correct credentials
- Verify `TBO_AIR_USERNAME=Hackathon` (no spaces)

**Import errors:**
```bash
source venv/bin/activate  # Activate venv first
```

### Frontend Issues
**CORS errors:**
- Backend needs `CORS_ORIGINS` in `.env`
- FastAPI add: `app.add_middleware(CORSMiddleware, allow_origins=["*"])`

**API not found:**
- Check `NEXT_PUBLIC_API_URL=http://localhost:8000` in frontend `.env.local`

---

## 📚 Key Documentation

- [Backend Module Guide](modules/backend/README.md) - FastAPI setup
- [TBO Air API Guide](modules/tbo-integration/air-api/README.md) - Flight search
- [TBO Hotel API Guide](modules/tbo-integration/hotel-api/README.md) - Hotel recovery
- [OpenSky Guide](modules/data-sources/opensky/README.md) - Historical data
- [Weather Guide](modules/data-sources/weather/README.md) - Forecasts

---

## 🎯 Success Criteria (MVP)

By end of Day 2, demo should show:
1. ✅ User enters: DXB → DEL, March 15
2. ✅ Backend calls TBO Air API, returns 270 flights
3. ✅ Backend calculates risk score (e.g., 65/100 - Medium)
4. ✅ Frontend displays flights with risk indicators
5. ✅ High-risk flight shows hotel recovery options
6. ✅ Hotels from TBO Hotel API (Dubai Airport hotels)

**Demo script:**
> "I'm searching for flights from Dubai to Delhi on March 15. FlightRiskRadar analyzed 270 available flights and shows this SpiceJet flight has a 65% risk score due to historical delays on this route and weather conditions. For high-risk flights, it automatically suggests backup accommodation near the airport."

---

## ⏱ Time Estimates

- Backend core: 6-8 hours
- Frontend core: 4-6 hours
- TBO integration: 4-5 hours (mostly done, needs Python clients)
- Data sources: 3-4 hours
- Testing & polish: 4-6 hours
- **Total: 21-29 hours** (fits in 2-3 days with 2-3 developers)

---

## 🚢 Deployment (Optional)

### Backend → GCP Cloud Run
```bash
cd modules/backend

# Create Dockerfile
cat > Dockerfile << EOF
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]
EOF

# Deploy
gcloud builds submit --tag gcr.io/PROJECT_ID/flightrisk-backend
gcloud run deploy flightrisk-backend \
  --image gcr.io/PROJECT_ID/flightrisk-backend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars "GOOGLE_API_KEY=$GOOGLE_API_KEY,OPENWEATHER_API_KEY=$OPENWEATHER_API_KEY"
```

### Frontend → Vercel
```bash
cd modules/frontend
vercel
# Follow prompts, add environment variables in dashboard
```

---

## 👥 Team Allocation (3 developers)

**Developer 1 (Backend Lead):**
- Day 1: TBO integration, /search endpoint, risk scoring
- Day 2: Hotel recovery, Gemini integration, deployment

**Developer 2 (Frontend Lead):**
- Day 1: Next.js setup, search form, API integration
- Day 2: Results display, risk visualization, hotel UI

**Developer 3 (Data/Full-stack):**
- Day 1: OpenSky client, Weather client, help backend
- Day 2: Testing, bug fixes, documentation, help frontend

**Timeline flexibility:** If only 2 developers, skip optional data sources (OpenSky, Weather) and focus on TBO + basic UI.
