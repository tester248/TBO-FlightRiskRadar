# Data Sources - Updated Architecture

## Overview

**Strategy:** Local-first, free-tier APIs, minimal cloud dependencies  
**Timeline:** 2-day build (Feb 26-28, 2026)

---

## 🎯 Selected Data Sources

### 1. TBO Air API (Primary Flight Source)
**Status:** ✅ Tested and working  
**Purpose:** Real-time flight availability and pricing  
**Why:** Provides actual bookable flights, no need for SerpAPI

**Endpoints:**
- Authentication: `http://Sharedapi.tektravels.com/SharedData.svc/rest/Authenticate`
- Search: `http://api.tektravels.com/BookingEngineService_Air/AirService.svc/rest/Search`

**Test Results:**
- DXB → DEL: 270 flights found
- SpiceJet: INR 7,159, 195 min duration
- Response time: ~30 seconds

**Credentials:**
```
ClientId: ApiIntegrationNew
Username: Hackathon
Password: Hackathon@1234
```

---

### 2. TBO Hotel API (Recovery Accommodation)
**Status:** ✅ Tested and working  
**Purpose:** Hotel recommendations for high-risk flights  
**Why:** Direct booking integration for disruption recovery

**Endpoint:** `http://api.tbotechnology.in/TBOHolidays_HotelAPI`

**Test Results:**
- Dubai: 2,845 hotels available
- City code mapping working
- Basic Auth functioning

**Credentials:**
```
Username: hackathontest
Password: Hac@98147521
```

---

### 3. OpenSky Network (Historical Flight Data)
**Status:** ✅ Available (FREE!)  
**Purpose:** Historical delay patterns and route reliability  
**Why:** No API key required, comprehensive data 2016-present

**Connection:**
```python
import trino

conn = trino.dbapi.connect(
    host='trino.opensky-network.org',
    port=443,
    http_scheme='https',
    catalog='minio',
    schema='osky'
)
```

**Key Tables:**
- `state_vectors_data4` - Historical flight tracks
- Partitioned by `day` for fast queries
- Includes origin/destination airport (ICAO codes)

**Example Query:**
```sql
SELECT 
    COUNT(*) as total_flights,
    AVG(lastcontact - firstseen) / 60 as avg_flight_time_minutes
FROM state_vectors_data4
WHERE day >= DATE '2025-08-01'
    AND day <= DATE '2026-02-01'
    AND origin = 'OMDB'  -- Dubai
    AND destination = 'VIDP'  -- Delhi
```

**Advantages:**
- ✅ FREE (no API key)
- ✅ Historical data back to 2016
- ✅ Real flight tracks
- ✅ No rate limits (reasonable usage)

**Implementation:** See [modules/data-sources/opensky/README.md](modules/data-sources/opensky/README.md)

---

### 4. OpenWeather API (Weather Forecasts)
**Status:** 🔑 Requires API key (FREE tier)  
**Purpose:** Weather risk assessment for flight dates  
**Why:** Free tier sufficient (1,000 calls/day)

**Free Tier:**
- 1,000 API calls/day
- 5-day forecast (3-hour intervals)
- Current weather + alerts

**Signup:** https://openweathermap.org/api (2 minutes)

**Endpoint:**
```
GET https://api.openweathermap.org/data/2.5/forecast
?q={city}&appid={API_KEY}&units=metric
```

**Response:**
```json
{
  "list": [
    {
      "dt": 1709000000,
      "main": {"temp": 28.5, "humidity": 65},
      "weather": [{"main": "Clear", "description": "clear sky"}],
      "wind": {"speed": 3.5},
      "clouds": {"all": 10}
    }
  ]
}
```

**Implementation:** See [modules/data-sources/weather/README.md](modules/data-sources/weather/README.md)

---

### 5. Groq AI (AI Risk Summaries)
**Status:** 🔑 Requires API key (FREE tier)  
**Purpose:** Natural language risk explanations  
**Why:** Excellent free tier (14,400 requests/day) + blazing fast!

**Free Tier:**
- 14,400 requests/day (10x more than Gemini!)
- Llama 3.1 70B, Mixtral, Gemma models
- Ultra-fast inference (<1s)
- Text generation

**Signup:** https://console.groq.com/keys (2 minutes)

**Usage:**
```python
from groq import Groq
import os

client = Groq(api_key=os.getenv('GROQ_API_KEY'))

response = client.chat.completions.create(
    model="llama-3.1-70b-versatile",
    messages=[{
        "role": "user",
        "content": f"""
        Analyze this flight risk score:
        - Route: {origin} to {destination}
        - Risk Score: {risk_score}/100
        - Historical delays: {delay_rate}%
        - Weather: {weather_condition}
        
        Provide a brief passenger-friendly explanation.
        """
    }],
    temperature=0.7,
    max_tokens=200
)

print(response.choices[0].message.content)
```

**Implementation:** See [modules/data-sources/groq/README.md](modules/data-sources/groq/README.md)

---

## ❌ Removed Data Sources

### SerpAPI (Why removed?)
- **Reason:** TBO Air API already provides real-time flight search
- **Redundancy:** No need for two flight search sources
- **Cost:** SerpAPI free tier only 100 searches/month
- **Decision:** Use TBO as single source of truth for flights

### BigQuery (Why removed?)
- **Reason:** Too slow to set up in 2-day timeline
- **Replacement:** OpenSky Network provides similar historical data
- **Complexity:** Requires GCP authentication, service accounts
- **Decision:** OpenSky Trino is simpler and free

### Elasticsearch (Why removed?)
- **Reason:** Not critical for MVP risk scoring
- **Complexity:** Requires hosting, vector embeddings setup
- **Timeline:** 2 days insufficient for sentiment analysis
- **Decision:** Focus on quantitative risk (delays, weather) first

---

## 📊 Data Flow Architecture

```
User Search Request
        ↓
FastAPI Backend (/search)
        ↓
┌───────┴───────┬──────────┬────────────┐
│               │          │            │
TBO Air API   OpenSky   Weather   Groq AI
(Real-time    (History) (Forecast) (Summary)
 flights)
│               │          │            │
└───────┬───────┴──────────┴────────────┘
        ↓
Risk Calculation Engine
- Historical delay rate: 40%
- Weather conditions: 30%
- Route reliability: 20%
- Airline performance: 10%
        ↓
Risk Score (0-100)
        ↓
┌───────┴───────┐
│ High Risk?    │
│ (Score > 70)  │
└───────┬───────┘
        ↓ Yes
TBO Hotel API
(Recovery options)
        ↓
Complete Response
→ Frontend Display
```

---

## 🔑 Required API Keys

**Setup Time:** 5 minutes total

1. **OpenWeather API**
   - Go to: https://openweathermap.org/api
   - Sign up for free
   - Copy API key
   - Add to `.env`: `OPENWEATHER_API_KEY=your_key`

2. **Groq AI API**
   - Go to: https://console.groq.com/keys
   - Sign up for free
   - Click "Create API Key"
   - Copy key
   - Add to `.env`: `GROQ_API_KEY=your_key`

3. **TBO APIs**
   - ✅ Already have credentials (in apicreds.txt)
   - ✅ Already in `.env.example`

4. **OpenSky Network**
   - ✅ No API key needed!

---

## 💾 Caching Strategy

**Why cache?** Avoid hitting API rate limits during development/testing

**What to cache:**
- OpenSky historical queries (TTL: 24 hours - data updates daily)
- Weather forecasts (TTL: 6 hours - forecasts update every 6h)
- TBO authentication token (TTL: 23 hours - valid for 24h)

**What NOT to cache:**
- TBO flight searches (prices change constantly)
- Groq AI responses (user-specific)

**Implementation:**
```python
from shared.utils.cache import simple_cache

@simple_cache(ttl=86400)  # 24 hours
async def get_historical_delays(origin, destination):
    return await opensky_client.query_delays(origin, destination)

@simple_cache(ttl=21600)  # 6 hours
async def get_weather_forecast(city, date):
    return await weather_client.get_forecast(city, date)
```

---

## 🧪 Testing Data Sources

### Quick Connection Tests

**OpenSky:**
```bash
cd modules/data-sources/opensky
python -c "
import trino
conn = trino.dbapi.connect(
    host='trino.opensky-network.org',
    port=443,
    http_scheme='https',
    catalog='minio',
    schema='osky'
)
cursor = conn.cursor()
cursor.execute('SELECT COUNT(*) FROM state_vectors_data4 WHERE day = DATE \'2026-02-20\'')
print('✓ OpenSky connected:', cursor.fetchone()[0], 'records')
"
```

**OpenWeather:**
```bash
curl "https://api.openweathermap.org/data/2.5/forecast?q=Dubai&appid=$OPENWEATHER_API_KEY&units=metric" | jq .list[0].weather[0]
```

**Groq:**
```bash
python -c "
from groq import Groq
import os
client = Groq(api_key=os.getenv('GROQ_API_KEY'))
response = client.chat.completions.create(
    model='llama-3.1-8b-instant',
    messages=[{'role': 'user', 'content': 'Say hello'}]
)
print('✓ Groq connected:', response.choices[0].message.content)
"
```

---

## 📈 Performance Expectations

| Data Source | Latency | Rate Limit | Cache Strategy |
|------------|---------|------------|----------------|
| TBO Air | 30-60s | Unknown | None (real-time) |
| TBO Hotel | 5-10s | Unknown | None (real-time) |
| OpenSky | 10-30s | Reasonable use | 24h (historical) |
| OpenWeather | <1s | 1,000/day | 6h (forecast) |
| Groq | <1s | 14,400/day | None (unique) |

**Total search latency:** 45-90 seconds (TBO Air is bottleneck)

**Optimization:**
- Parallel API calls where possible
- Cache historical/weather data
- Show loading states in UI
- Consider pre-fetching popular routes

---

## 🎯 Risk Calculation Algorithm

```python
def calculate_risk_score(flight, historical, weather):
    """
    Risk Score = Weighted average
    
    Components:
    - Historical delay rate (40%): From OpenSky
    - Weather conditions (30%): From OpenWeather
    - Route reliability (20%): From OpenSky
    - Airline performance (10%): From OpenSky or static
    
    Returns: 0-100 (0 = very safe, 100 = very risky)
    """
    
    score = 0
    
    # Historical delays (0-40 points)
    if historical.get('data_available'):
        delay_rate = historical['avg_delay_minutes'] / 60  # Convert to hours
        score += min(40, delay_rate * 10)
    else:
        score += 20  # Neutral score if no data
    
    # Weather (0-30 points)
    weather_risk = weather.get('risk_score', 0)
    score += (weather_risk / 100) * 30
    
    # Route reliability (0-20 points)
    if historical.get('data_available'):
        reliability = historical['reliability_score']  # 0-100
        score += (1 - reliability/100) * 20
    else:
        score += 10  # Neutral
    
    # Airline performance (0-10 points)
    # Simplified: use static ratings or future enhancement
    airline_risk = get_airline_risk(flight.airline)
    score += airline_risk
    
    return min(100, round(score))

def get_risk_level(score):
    """Convert score to human-readable level"""
    if score >= 70:
        return "high", "red"
    elif score >= 40:
        return "medium", "yellow"
    else:
        return "low", "green"
```

---

## 🚀 Integration Checklist

- [ ] Get OpenWeather API key
- [ ] Get Groq API key
- [ ] Add keys to `.env` file
- [ ] Test OpenSky connection
- [ ] Test OpenWeather API
- [ ] Test Groq API
- [ ] Verify TBO Air credentials
- [ ] Verify TBO Hotel credentials
- [ ] Implement caching utilities
- [ ] Create backend service clients
- [ ] Test risk calculation with sample data
- [ ] Integrate with FastAPI endpoints

---

## 📚 Reference Documentation

- [OpenSky Network Docs](https://opensky-network.org/data/trino)
- [OpenWeather API Docs](https://openweathermap.org/api)
- [Groq API Docs](https://console.groq.com/docs)
- [TBO Air API Results](../TBO_API_COMPLETE_TEST_RESULTS.md)
- [Module README Files](../modules/)

---

## 💡 Future Enhancements (Post-MVP)

If time after 2-day deadline:
1. Add airline sentiment analysis (scrape reviews)
2. Real-time weather alerts integration
3. Multi-city route optimization
4. Historical price trends
5. Carbon footprint calculation
6. Travel insurance recommendations
