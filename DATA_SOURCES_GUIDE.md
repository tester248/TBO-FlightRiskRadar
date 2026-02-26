# FlightRiskRadar Data Sources Guide
## How to Get Enough Historical & Real-Time Data

**Status:** February 26, 2026  
**Priority:** Essential for hackathon demo & production

---

## 📊 Current Data Stack (What You Already Have)

### ✅ 1. Historical Flight Data - BigQuery

**Status:** ALREADY INTEGRATED

**What You Have:**
```python
# From bigquery_tool.py
Dataset: airline_data
Table: flight_data
Years: 2009-2018 (10 years of data)
Records: ~50 million flights
```

**Source:** US Department of Transportation (DOT) Bureau of Transportation Statistics

**Columns Available:**
```
- FL_DATE: Flight date
- OP_CARRIER: Airline code (AA, DL, UA, etc.)
- OP_CARRIER_FL_NUM: Flight number
- ORIGIN: Origin airport
- DEST: Destination airport
- DEP_DELAY: Departure delay in minutes
- ARR_DELAY: Arrival delay in minutes
- CANCELLED: Cancellation flag (0/1)
- DIVERTED: Diversion flag (0/1)
- DISTANCE: Distance in miles
- CARRIER_DELAY: Delay caused by carrier
- WEATHER_DELAY: Delay caused by weather
- NAS_DELAY: Delay caused by National Aviation System
- SECURITY_DELAY: Security delay
- LATE_AIRCRAFT_DELAY: Late incoming aircraft delay
```

**How You Got It:**
```bash
# Already loaded into Google Cloud BigQuery
# Accessible via: crafty-cairn-469222-a8.airline_data.flight_data
```

**Query Cost:** ~$0.005 per query (Google BigQuery pricing)

---

### ✅ 2. Sentiment/Review Data - Elasticsearch

**Status:** ALREADY INTEGRATED

**What You Have:**
```python
# From airline-sentiment-elasticsearch/main.py
Index: airline_reviews (1,836 reviews)
Index: airport_reviews (450 reviews)
Total: 2,286 indexed reviews
```

**Data Structure:**
```json
{
  "airline_code": "AA",
  "airline_name": "American Airlines",
  "review_text": "Great service, clean cabin...",
  "rating": 4,
  "review_date": "2024-11-15",
  "customer_type": "Business",
  "sentiment_score": 0.85,
  "categories": {
    "customer_service": 5,
    "baggage_handling": 4,
    "seat_comfort": 4
  },
  "review_embedding": [0.123, -0.456, ...] // 768-dim Gemini embedding
}
```

**How to Get More:**

#### Option A: Web Scraping (Recommended for Hackathon)
```python
# Sources to scrape:
# 1. Skytrax (skytrax.com) - 100k+ airline reviews
# 2. TripAdvisor - Airport reviews
# 3. Google Flights reviews
# 4. Reddit r/airlines, r/travel

# Simple scraper example:
import requests
from bs4 import BeautifulSoup

def scrape_skytrax_reviews(airline_code, pages=10):
    reviews = []
    base_url = f"https://www.airlinequality.com/airline-reviews/{airline_code}"
    
    for page in range(1, pages + 1):
        response = requests.get(f"{base_url}/page/{page}")
        soup = BeautifulSoup(response.content, 'html.parser')
        
        for review in soup.find_all('article', class_='comp_review-review'):
            reviews.append({
                'text': review.find('div', class_='text_content').text,
                'rating': review.find('span', itemprop='ratingValue').text,
                'date': review.find('time', itemprop='datePublished')['datetime']
            })
    
    return reviews

# Then index to Elasticsearch:
from elasticsearch import Elasticsearch
import google.generativeai as genai

es = Elasticsearch(...)
model = genai.GenerativeModel('gemini-2.0-flash')

for review in reviews:
    # Generate embedding
    embedding = genai.embed_content(
        model='models/text-embedding-004',
        content=review['text']
    )['embedding']
    
    # Index
    es.index(index='airline_reviews', document={
        **review,
        'review_embedding': embedding
    })
```

**Cost:** Free (scraping) + $0.0001 per embedding

#### Option B: Purchase Dataset
- **Aviation Data Portal:** ~$500 for 50k reviews
- **Kaggle Datasets:** Free airline review datasets
- **Data.gov:** Free government aviation data

#### Option C: Use Sample Data (MVP)
```python
# For hackathon demo, your 2,286 reviews are SUFFICIENT
# Focus on quality over quantity
```

---

### ✅ 3. Real-Time Flight Data - SerpAPI

**Status:** ALREADY INTEGRATED

**What You Have:**
```python
# From data_analyst_agent.py
API: SerpAPI Google Flights
Endpoint: https://serpapi.com/search
Key: SERPAPI_API_KEY (from environment)
```

**What It Provides:**
- Live flight availability
- Pricing
- Airlines operating the route
- Departure/arrival times
- Aircraft type
- Number of stops

**Example Query:**
```python
import requests

params = {
    "engine": "google_flights",
    "departure_id": "JFK",
    "arrival_id": "LAX",
    "outbound_date": "2026-03-15",
    "api_key": "your_serpapi_key"
}

response = requests.get("https://serpapi.com/search", params=params)
flights = response.json()['best_flights']
```

**Cost:** $50/month for 5,000 searches (free tier: 100 searches/month)

**How to Get API Key:**
1. Sign up at https://serpapi.com
2. Free tier gives 100 searches/month
3. For hackathon: Free tier is SUFFICIENT (you'll do <50 queries in demo)

---

### ✅ 4. Weather Data - OpenWeather API

**Status:** ALREADY INTEGRATED

**What You Have:**
```python
# From weather_intelligence_agent.py
API: OpenWeatherMap API
Endpoints:
  - Current weather: /weather
  - 5-day forecast: /forecast
```

**Data Provided:**
```json
{
  "weather": [{"main": "Snow", "description": "heavy snow"}],
  "main": {
    "temp": 28,
    "feels_like": 18,
    "humidity": 85
  },
  "wind": {"speed": 15, "deg": 180},
  "visibility": 2000,
  "clouds": {"all": 90},
  "forecast": [...] // 5-day hourly
}
```

**Cost:** Free tier: 1,000 calls/day

**How to Get API Key:**
1. Sign up at https://openweathermap.org/api
2. Free tier is sufficient for hackathon
3. Activate "5 Day / 3 Hour Forecast" API

---

### ✅ 5. AI Analysis - Google Gemini

**Status:** ALREADY INTEGRATED

**What You Have:**
```python
Model: gemini-2.0-flash
Use Cases:
  - Risk explanation generation
  - Sentiment analysis
  - Text embeddings (768-dim)
  - Natural language interfaces
```

**Cost:** Free tier: 1,500 requests/day

**How to Get API Key:**
1. Go to https://aistudio.google.com/
2. Create API key
3. Export: `export GOOGLE_API_KEY=your_key`

---

## 🆕 What Data You Need to Add

### 🔄 1. TBO Hotel/Flight Data (For Recovery Agent)

**Status:** TO BE INTEGRATED

**APIs:**
```
Hotel API: http://api.tbotechnology.in/TBOHolidays_HotelAPI
Air API: [URL needed from TBO support]
Credentials: Already tested (see test_tbo_final.py)
```

**Data Flow:**
```
Risk Score >= 70 → Query TBO Hotel API
  ↓
Get city code for airport (CityList API)
  ↓
Get hotels for city (TBOHotelCodeList API)
  ↓
Search availability (Search API)
  ↓
Return refundable hotels with pricing
```

**Cost:** Free for hackathon (provided credentials)

---

### 🔄 2. Airport Complexity Data (OPTIONAL)

**What You Need:**
- Airport terminal maps
- Minimum connection times (MCT)
- Security checkpoint wait times
- Gate-to-gate distances

**Free Sources:**

#### Option A: FAA Airport Data
```bash
# Download from FAA
curl -O https://www.faa.gov/airports/airport_safety/airportdata_5010/menu/index.cfm

# Parse CSV
import pandas as pd
airports = pd.read_csv('airports.csv')
```

#### Option B: Manual Entry (Hackathon-Friendly)
```python
# Create static lookup for top 30 US airports
AIRPORT_COMPLEXITY = {
    "ORD": {
        "terminals": 5,
        "min_connection_time": 60,  # minutes
        "avg_security_wait": 25,
        "terminal_transfer_time": 15,
        "complexity_score": 8.5  # 0-10 scale
    },
    "JFK": {
        "terminals": 6,
        "min_connection_time": 90,
        "avg_security_wait": 30,
        "terminal_transfer_time": 20,
        "complexity_score": 9.0
    },
    # Add 28 more...
}
```

**Recommended:** Manual entry for hackathon (30 airports = 2 hours work)

---

### 🔄 3. Airline Performance Metrics (OPTIONAL)

**What You Need:**
- On-time performance by carrier
- Cancellation rates
- Customer satisfaction scores

**Free Source:** Already in BigQuery!

```sql
-- Query to get airline performance
SELECT 
  OP_CARRIER as airline_code,
  COUNT(*) as total_flights,
  AVG(CASE WHEN ARR_DELAY <= 15 THEN 1 ELSE 0 END) as on_time_rate,
  AVG(CANCELLED) as cancellation_rate,
  AVG(ARR_DELAY) as avg_delay_minutes
FROM `airline_data.flight_data`
WHERE FL_DATE >= '2017-01-01' AND FL_DATE <= '2018-12-31'
GROUP BY OP_CARRIER
```

---

## 📈 Data Acquisition Strategy

### For Hackathon MVP (Next 48-72 Hours)

**Priority 1: Use What You Have** ✅
```
✅ BigQuery historical data (2009-2018) - SUFFICIENT
✅ Elasticsearch reviews (2,286) - SUFFICIENT for demo
✅ SerpAPI (100 free searches) - SUFFICIENT for 20-30 demos
✅ OpenWeather (1,000 calls/day) - SUFFICIENT
✅ Gemini (1,500 calls/day) - SUFFICIENT
✅ TBO APIs (tested & working) - SUFFICIENT
```

**Priority 2: Quick Wins (If Time)**
```
🔄 Scrape 500 more airline reviews from Skytrax (3 hours)
🔄 Manual entry of 30 airport complexity records (2 hours)
🔄 Cache BigQuery results to reduce query costs (1 hour)
```

**Priority 3: Future Enhancements** ⏸️
```
⏸️ Purchase comprehensive review dataset
⏸️ Integrate live flight status APIs (FlightAware, FlightStats)
⏸️ Add social media sentiment (Twitter API)
⏸️ Historical weather correlation data
```

---

## 🚀 Quick Start: Verify Your Data Access

### Test Script

```python
#!/usr/bin/env python3
"""Verify all data sources are accessible"""

import os
from google.cloud import bigquery
from elasticsearch import Elasticsearch
import google.generativeai as genai
import requests

print("Testing FlightRiskRadar Data Sources\n" + "="*50)

# 1. BigQuery
print("\n1. BigQuery Historical Data:")
try:
    client = bigquery.Client()
    query = "SELECT COUNT(*) as count FROM `airline_data.flight_data` LIMIT 1"
    result = list(client.query(query))[0]
    print(f"   ✅ Connected - {result.count:,} flight records available")
except Exception as e:
    print(f"   ❌ Failed: {e}")

# 2. Elasticsearch
print("\n2. Elasticsearch Reviews:")
try:
    es = Elasticsearch(
        os.environ['ELASTICSEARCH_URL'],
        api_key=os.environ['ELASTICSEARCH_API_KEY']
    )
    airline_count = es.count(index='airline_reviews')['count']
    airport_count = es.count(index='airport_reviews')['count']
    print(f"   ✅ Connected - {airline_count} airline + {airport_count} airport reviews")
except Exception as e:
    print(f"   ❌ Failed: {e}")

# 3. SerpAPI
print("\n3. SerpAPI Flight Search:")
try:
    response = requests.get(
        "https://serpapi.com/search",
        params={
            "engine": "google_flights",
            "departure_id": "JFK",
            "arrival_id": "LAX",
            "outbound_date": "2026-03-15",
            "api_key": os.environ.get('SERPAPI_API_KEY')
        }
    )
    flights = response.json().get('best_flights', [])
    print(f"   ✅ Connected - {len(flights)} flights found")
except Exception as e:
    print(f"   ❌ Failed: {e}")

# 4. OpenWeather
print("\n4. OpenWeather Forecast:")
try:
    response = requests.get(
        "https://api.openweathermap.org/data/2.5/weather",
        params={
            "q": "Chicago",
            "appid": os.environ.get('OPENWEATHER_API_KEY')
        }
    )
    weather = response.json()
    print(f"   ✅ Connected - Current: {weather['weather'][0]['description']}")
except Exception as e:
    print(f"   ❌ Failed: {e}")

# 5. Gemini
print("\n5. Google Gemini AI:")
try:
    genai.configure(api_key=os.environ['GOOGLE_API_KEY'])
    model = genai.GenerativeModel('gemini-2.0-flash')
    response = model.generate_content("Say 'test successful'")
    print(f"   ✅ Connected - {response.text[:30]}")
except Exception as e:
    print(f"   ❌ Failed: {e}")

# 6. TBO APIs
print("\n6. TBO Hotel API:")
try:
    from base64 import b64encode
    creds = b64encode(b"hackathontest:Hac@98147521").decode()
    response = requests.get(
        "http://api.tbotechnology.in/TBOHolidays_HotelAPI/CountryList",
        headers={"Authorization": f"Basic {creds}"}
    )
    countries = response.json()
    print(f"   ✅ Connected - {len(countries.get('CountryList', []))} countries available")
except Exception as e:
    print(f"   ❌ Failed: {e}")

print("\n" + "="*50)
print("Data Source Verification Complete")
```

**Run This:**
```bash
cd /workspaces/FlightRiskRadar
python3 verify_data_sources.py
```

---

## 💰 Cost Analysis

### Hackathon Demo (3 days, 50 queries)

| Data Source | Cost | Status |
|-------------|------|--------|
| BigQuery | $0.025 (5 queries × $0.005) | ✅ Free tier |
| Elasticsearch | $0 (self-hosted) | ✅ Included |
| SerpAPI | $0 (100 free searches) | ✅ Free tier |
| OpenWeather | $0 (1000 free calls/day) | ✅ Free tier |
| Gemini | $0 (1500 free req/day) | ✅ Free tier |
| TBO APIs | $0 (hackathon access) | ✅ Provided |
| **Total** | **$0.03** | ✅ **FREE** |

### Production (1000 users/month)

| Data Source | Cost | Notes |
|-------------|------|-------|
| BigQuery | $50/month | Cache aggressively |
| Elasticsearch Cloud | $95/month | Elastic Cloud Standard |
| SerpAPI | $50/month | 5,000 searches |
| OpenWeather | $0 | Still free tier |
| Gemini | $50/month | Or Cloud Function tier |
| TBO APIs | Commission-based | Per booking |
| **Total** | **$245/month** | + TBO commissions |

---

## 🎯 Recommendations

### For Hackathon Success TODAY:

1. **Don't acquire new data** - You have enough:
   - 10 years of historical flights ✅
   - 2,286 sentiment reviews ✅
   - Real-time APIs working ✅

2. **Focus on integration:**
   - Connect TBO Recovery Agent to existing risk scores
   - Polish the UI to show data insights
   - Create compelling demo scenarios

3. **Demo Data Prep:**
   ```python
   # Create 3 preset scenarios for judges:
   DEMO_SCENARIOS = [
       {
           "name": "Winter Chicago Layover",
           "route": "JFK → ORD → LAX",
           "date": "2026-12-15",  # Winter
           "expected": "HIGH risk + good hotel options"
       },
       {
           "name": "Summer Direct Flight",
           "route": "SFO → BOS",
           "date": "2026-07-20",  # Summer
           "expected": "LOW risk + no recovery needed"
       },
       {
           "name": "Hurricane Season Miami",
           "route": "ATL → MIA",
           "date": "2026-09-10",  # Hurricane season
           "expected": "CRITICAL risk + limited hotels"
       }
   ]
   ```

4. **Cache Everything:**
   ```python
   # Cache BigQuery results for demo
   # Cache TBO hotel searches
   # Pre-generate embeddings
   # Reduces latency + prevents rate limits
   ```

---

## 📁 Deliverables

**Created Files:**
- `/workspaces/FlightRiskRadar/verify_data_sources.py` - (create this to test)

**Documentation:**
- This guide explains all data sources
- [TBO_API_TEST_RESULTS.md](TBO_API_TEST_RESULTS.md) - TBO integration details
- [ARCHITECTURE.md](prototype/flightriskradar-main/ARCHITECTURE.md) - System overview

**Next Steps:**
1. Run `verify_data_sources.py` to confirm all APIs working
2. Continue with TBO Recovery Agent implementation
3. Create demo scenarios with pre-fetched data

---

**Summary:** You already have ALL the data needed for a winning hackathon demo. Focus on building the integration, not acquiring more data. The 10 years of BigQuery data + 2,286 reviews + live APIs are more than sufficient to demonstrate the concept and win judges' approval. 🏆
