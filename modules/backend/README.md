# Backend Module

## Purpose
FastAPI backend service for FlightRiskRadar - orchestrates flight search, risk analysis, and hotel recovery recommendations.

## Tech Stack
- **Framework**: FastAPI
- **Language**: Python 3.11+
- **AI**: Google Gemini API
- **HTTP Client**: httpx
- **Validation**: Pydantic

## Environment Variables

Create `.env` file:

```env
# TBO API Credentials
TBO_AIR_CLIENT_ID=ApiIntegrationNew
TBO_AIR_USERNAME=Hackathon
TBO_AIR_PASSWORD=Hackathon@1234
TBO_HOTEL_USERNAME=hackathontest
TBO_HOTEL_PASSWORD=Hac@98147521

# Groq AI (Fast inference, high quota)
GROQ_API_KEY=your_groq_api_key_here

# OpenWeather API
OPENWEATHER_API_KEY=your_openweather_key_here

# Server Config
HOST=0.0.0.0
PORT=8000
DEBUG=true
```

## Getting Started

### Create Virtual Environment
```bash
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

### Install Dependencies
```bash
pip install fastapi uvicorn httpx pydantic python-dotenv groq
```

### Run Development Server
```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
# API available at http://localhost:8000
# Docs at http://localhost:8000/docs
```

## Project Structure

```
backend/
├── main.py                   # FastAPI app entry point
├── routers/
│   ├── search.py             # Flight search endpoints
│   └── health.py             # Health check
├── services/
│   ├── risk_analyzer.py      # Risk calculation logic
│   ├── tbo_client.py         # TBO API integration
│   ├── weather_client.py     # OpenWeather integration
│   └── opensky_client.py     # OpenSky historical data
├── models/
│   ├── request.py            # Pydantic request models
│   └── response.py           # Pydantic response models
└── utils/
    ├── logger.py             # Logging setup
    └── config.py             # Configuration management
```

## API Endpoints

### POST /search
Search flights with risk analysis

**Request:**
```json
{
  "origin": "DXB",
  "destination": "DEL",
  "date": "2026-03-15",
  "passengers": 1,
  "cabin_class": 1
}
```

**Response:**
```json
{
  "flights": [
    {
      "flight_number": "SG123",
      "airline": "SpiceJet",
      "departure_time": "2026-03-15T10:30:00",
      "arrival_time": "2026-03-15T13:45:00",
      "price": 7159,
      "currency": "INR",
      "risk_score": 35,
      "risk_factors": {
        "weather": "low",
        "historical_delays": "medium",
        "route_reliability": "high"
      }
    }
  ],
  "hotel_recovery": [
    {
      "hotel_name": "Dubai Airport Hotel",
      "distance": "2km",
      "price": 150,
      "rating": 4.5
    }
  ]
}
```

### GET /health
Health check endpoint

## Risk Analysis Algorithm

```python
def calculate_risk_score(flight, historical_data, weather_data):
    """
    Risk Score = Weighted average of:
    - Historical delay rate (40%)
    - Weather conditions (30%)
    - Layover time adequacy (20%)
    - Airline reliability (10%)
    
    Returns: 0-100 (0=safe, 100=high risk)
    """
    score = 0
    
    # Historical delays from OpenSky
    delay_rate = get_route_delay_rate(flight.origin, flight.destination)
    score += delay_rate * 0.4
    
    # Weather risks
    weather_risk = analyze_weather(flight.date, flight.destination)
    score += weather_risk * 0.3
    
    # Layover adequacy (if multi-leg)
    if flight.has_layover:
        layover_risk = calculate_layover_risk(flight.layover_minutes)
        score += layover_risk * 0.2
    
    # Airline reliability from historical data
    airline_risk = get_airline_reliability(flight.airline)
    score += airline_risk * 0.1
    
    return min(100, score)
```

## Service Integration

### TBO Air API Client
```python
from services.tbo_client import TBOAirClient

client = TBOAirClient()
token = await client.authenticate()
flights = await client.search_flights(
    origin="DXB",
    destination="DEL", 
    date="2026-03-15"
)
```

### OpenSky Historical Data
```python
from services.opensky_client import OpenSkyClient

client = OpenSkyClient()
delays = await client.get_historical_delays(
    origin="OMDB",  # ICAO code for DXB
    destination="VIDP",  # ICAO code for DEL
    months_back=12
)
```

### Weather Integration
```python
from services.weather_client import WeatherClient

client = WeatherClient()
forecast = await client.get_forecast(
    city="Dubai",
    date="2026-03-15"
)
```

## Local Development Notes

- FastAPI auto-generates OpenAPI docs at `/docs`
- Use `/redoc` for alternative API documentation
- All API calls are async for performance
- CORS enabled for local frontend development
- Detailed logging to console in DEBUG mode

## Deployment

**Local Testing**
```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```

**GCP Cloud Run (When needed)**
```dockerfile
# Dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]
```

```bash
# Build and deploy
gcloud builds submit --tag gcr.io/PROJECT_ID/flightrisk-backend
gcloud run deploy flightrisk-backend \
  --image gcr.io/PROJECT_ID/flightrisk-backend \
  --platform managed \
  --region us-central1 \
  --set-env-vars "GOOGLE_API_KEY=$GOOGLE_API_KEY,TBO_AIR_USERNAME=Hackathon" \
  --allow-unauthenticated
```

## Testing Checklist

- [ ] `/health` endpoint returns 200
- [ ] `/search` accepts valid flight requests
- [ ] TBO authentication works
- [ ] Risk scores calculated correctly
- [ ] Hotel recovery triggered for high-risk flights
- [ ] Error handling for invalid inputs
- [ ] CORS headers set for frontend

## Common Issues

**TBO 401 Error**: Check credentials in .env file
**Gemini API Error**: Verify GOOGLE_API_KEY is set
**Import Errors**: Activate virtual environment
**Port in use**: Kill process on port 8000 or use different port

## Agent Instructions

This module is the core orchestration layer. Start with:
1. Set up FastAPI basic structure (`main.py`)
2. Create `/health` and `/search` endpoints
3. Integrate TBO Air API client (from tbo-integration module)
4. Add risk calculation logic
5. Integrate weather and historical data
6. Add hotel recovery recommendations

Priority: HIGH - Core service layer
Estimated Time: 12-16 hours
Dependencies: tbo-integration module, data-sources module
