# Module 4: Data Sources Configuration

**Owner:** Data Engineering Team  
**Status:** 🟡 Setup Required  
**Dependencies:** None (can start immediately)

---

## 📊 Overview

This module manages all external data sources used by FlightRiskRadar:
1. **BigQuery** - Historical flight data (2009-2018, ~50M records)
2. **Elasticsearch** - Sentiment reviews (2,286 indexed reviews with 768-dim vectors)
3. **SerpAPI** - Real-time flight search
4. **OpenWeather** - Weather forecasts (5-day)
5. **Google Gemini** - AI text generation and embeddings
6. **TBO APIs** - Flight and hotel booking (handled by Module 3)

---

## 🗂️ Data Source Details

### 1. BigQuery Historical Flight Data

**Purpose:** Analyze delay patterns, cancellation rates, seasonal trends

**Dataset Details:**
- Project: `your-gcp-project-id`
- Dataset: `airline_data`
- Table: `flight_data`
- Years: 2009-2018
- Records: ~50 million flights

**Schema:**
```sql
CREATE TABLE airline_data.flight_data (
  Year INT64,
  Month INT64,
  DayofMonth INT64,
  DayOfWeek INT64,
  UniqueCarrier STRING,      -- Airline code (e.g., "AA", "DL")
  FlightNum INT64,
  Origin STRING,              -- Origin airport code
  Dest STRING,                -- Destination airport code
  CRSDepTime INT64,          -- Scheduled departure time
  DepTime INT64,             -- Actual departure time
  DepDelay FLOAT64,          -- Departure delay in minutes
  CRSArrTime INT64,          -- Scheduled arrival time
  ArrTime INT64,             -- Actual arrival time
  ArrDelay FLOAT64,          -- Arrival delay in minutes
  Cancelled INT64,           -- 1 if cancelled, 0 otherwise
  Diverted INT64,            -- 1 if diverted, 0 otherwise
  Distance FLOAT64           -- Flight distance in miles
);
```

**Example Queries:**

```sql
-- Get average delay for specific airline on route
SELECT 
  UniqueCarrier,
  AVG(ArrDelay) as avg_delay_minutes,
  COUNT(*) as total_flights,
  SUM(CASE WHEN Cancelled = 1 THEN 1 ELSE 0 END) as cancellations
FROM `airline_data.flight_data`
WHERE Origin = 'ORD' 
  AND Dest = 'DFW'
  AND Year >= 2016
GROUP BY UniqueCarrier
ORDER BY avg_delay_minutes DESC;

-- Seasonal delay patterns
SELECT 
  Month,
  AVG(ArrDelay) as avg_delay,
  STDDEV(ArrDelay) as delay_variance
FROM `airline_data.flight_data`
WHERE Origin = 'ORD'
  AND Year >= 2016
  AND Cancelled = 0
GROUP BY Month
ORDER BY Month;

-- Worst performing routes
SELECT 
  Origin,
  Dest,
  AVG(ArrDelay) as avg_delay,
  COUNT(*) as flights,
  SUM(Cancelled) as cancellations
FROM `airline_data.flight_data`
WHERE Year >= 2017
GROUP BY Origin, Dest
HAVING COUNT(*) > 100
ORDER BY avg_delay DESC
LIMIT 20;
```

**Setup:**
```bash
# Authenticate with Google Cloud
gcloud auth application-default login

# Set project
gcloud config set project your-gcp-project-id

# Test connection
bq query --nouse_legacy_sql \
  'SELECT COUNT(*) as total_records FROM `airline_data.flight_data`'
```

**Python Client:**
```python
from google.cloud import bigquery

client = bigquery.Client(project="your-gcp-project-id")

query = """
SELECT AVG(ArrDelay) as avg_delay
FROM `airline_data.flight_data`
WHERE UniqueCarrier = @airline
  AND Origin = @origin
  AND Dest = @dest
  AND Year >= 2016
"""

job_config = bigquery.QueryJobConfig(
    query_parameters=[
        bigquery.ScalarQueryParameter("airline", "STRING", "AA"),
        bigquery.ScalarQueryParameter("origin", "STRING", "ORD"),
        bigquery.ScalarQueryParameter("dest", "STRING", "DFW"),
    ]
)

results = client.query(query, job_config=job_config).result()
for row in results:
    print(f"Average delay: {row.avg_delay} minutes")
```

---

### 2. Elasticsearch Sentiment Reviews

**Purpose:** Vector similarity search for qualitative flight experiences

**Cluster Details:**
- Provider: Elasticsearch Cloud (Serverless)
- URL: `https://your-elasticsearch-url.es.us-east-1.aws.elastic.cloud`
- Authentication: API Key
- Indices: `airline_reviews`, `airport_reviews`

**Index Structure:**

**airline_reviews** (1,836 documents)
```json
{
  "airline": "American Airlines",
  "rating": 4.5,
  "review_text": "Great service, comfortable seats, on-time departure...",
  "review_embedding": [0.123, -0.456, ...],  // 768-dim vector
  "categories": ["service", "comfort", "punctuality"],
  "date": "2024-01-15"
}
```

**airport_reviews** (450 documents)
```json
{
  "airport_code": "ORD",
  "airport_name": "O'Hare International Airport",
  "rating": 3.8,
  "review_text": "Long security lines, confusing terminal layout...",
  "review_embedding": [0.234, -0.567, ...],  // 768-dim vector
  "categories": ["security", "layout", "accessibility"],
  "date": "2024-02-10"
}
```

**Example Searches:**

```python
from elasticsearch import Elasticsearch

# Connect
es = Elasticsearch(
    "https://your-elasticsearch-url.es.us-east-1.aws.elastic.cloud",
    api_key="your-api-key"
)

# Vector similarity search (semantic)
from sentence_transformers import SentenceTransformer

model = SentenceTransformer('all-MiniLM-L6-v2')
query_embedding = model.encode("Is it safe for wheelchair users?")

response = es.search(
    index="airport_reviews",
    body={
        "knn": {
            "field": "review_embedding",
            "query_vector": query_embedding.tolist(),
            "k": 5,
            "num_candidates": 100
        },
        "query": {
            "term": {"airport_code": "ORD"}
        }
    }
)

for hit in response['hits']['hits']:
    print(f"Score: {hit['_score']}")
    print(f"Review: {hit['_source']['review_text']}")
```

**Setup:**
```bash
# Test connection
curl -X GET "https://your-elasticsearch-url/_cat/indices" \
  -H "Authorization: ApiKey your-api-key"

# Verify index mappings
curl -X GET "https://your-elasticsearch-url/airline_reviews/_mapping" \
  -H "Authorization: ApiKey your-api-key"
```

---

### 3. SerpAPI - Real-Time Flight Search

**Purpose:** Live flight availability and pricing

**Details:**
- Provider: SerpAPI (https://serpapi.com)
- Pricing: 100 free searches/month, then $50/5000 searches
- Rate Limit: 1 request/second (free tier)

**Example Request:**
```python
import requests

params = {
    "engine": "google_flights",
    "departure_id": "ORD",
    "arrival_id": "DFW",
    "outbound_date": "2026-03-15",
    "currency": "USD",
    "hl": "en",
    "api_key": "your-serpapi-key"
}

response = requests.get("https://serpapi.com/search", params=params)
data = response.json()

for flight in data.get("best_flights", []):
    print(f"Flight: {flight['flights'][0]['airline']}")
    print(f"Price: ${flight['price']}")
    print(f"Duration: {flight['total_duration']} min")
```

**Setup:**
```bash
# Get API key from https://serpapi.com/manage-api-key
export SERPAPI_API_KEY="your-api-key"

# Test connection
curl "https://serpapi.com/search?engine=google&q=test&api_key=$SERPAPI_API_KEY"
```

---

### 4. OpenWeather API - Weather Forecasts

**Purpose:** 5-day weather forecasts for origin/layover/destination cities

**Details:**
- Provider: OpenWeatherMap (https://openweathermap.org)
- Pricing: 1,000 free calls/day, then $0.0015/call
- Rate Limit: 60 calls/minute (free tier)

**Example Request:**
```python
import requests

# Get 5-day forecast
params = {
    "q": "Chicago,US",
    "appid": "your-openweather-api-key",
    "units": "imperial",  # Fahrenheit
    "cnt": 40  # 40 x 3-hour forecasts = 5 days
}

response = requests.get(
    "https://api.openweathermap.org/data/2.5/forecast",
    params=params
)

data = response.json()

for forecast in data['list']:
    dt = forecast['dt_txt']
    temp = forecast['main']['temp']
    weather = forecast['weather'][0]['description']
    print(f"{dt}: {temp}°F, {weather}")
```

**Airport → City Mapping:**
```python
AIRPORT_TO_CITY = {
    "ORD": "Chicago,US",
    "DFW": "Dallas,US",
    "ATL": "Atlanta,US",
    "LAX": "Los Angeles,US",
    "JFK": "New York,US",
    "DEN": "Denver,US",
    "LAS": "Las Vegas,US",
    # Add more as needed
}
```

**Setup:**
```bash
# Get API key from https://home.openweathermap.org/api_keys
export OPENWEATHER_API_KEY="your-api-key"

# Test connection
curl "https://api.openweathermap.org/data/2.5/weather?q=Chicago&appid=$OPENWEATHER_API_KEY"
```

---

### 5. Google Gemini AI

**Purpose:** Text generation (explanations, insights) and embeddings

**Details:**
- Provider: Google AI Studio (https://aistudio.google.com)
- Model: Gemini 2.0 Flash
- Pricing: 1,500 free requests/day
- Rate Limit: 15 RPM (free tier)

**Example - Text Generation:**
```python
import google.generativeai as genai

genai.configure(api_key="your-google-api-key")
model = genai.GenerativeModel('gemini-2.0-flash')

prompt = """
You are a flight risk analyst. Explain why this flight has a high risk score:
- Risk Score: 78/100
- Route: ORD → DFW (winter)
- Factors: 8" snow forecast, 34% historical delay rate, tight 90min connection

Generate a natural language explanation for travelers.
"""

response = model.generate_content(prompt)
print(response.text)
```

**Example - Embeddings:**
```python
# For Elasticsearch indexing
result = genai.embed_content(
    model="models/text-embedding-004",
    content="Great service, comfortable seats, on-time departure"
)

embedding = result['embedding']  # 768-dim vector
```

**Setup:**
```bash
# Get API key from https://aistudio.google.com/
export GOOGLE_API_KEY="your-api-key"

# Test with Python
python -c "import google.generativeai as genai; genai.configure(api_key='$GOOGLE_API_KEY'); print('OK')"
```

---

## 🔧 Environment Configuration

**Create `.env` file:**
```bash
# Copy template
cp .env.example .env

# Edit with your credentials
nano .env
```

**Environment Variables:**
```bash
# Google Cloud
GOOGLE_CLOUD_PROJECT=your-gcp-project-id
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
BIGQUERY_DATASET=airline_data

# Elasticsearch
ELASTICSEARCH_URL=https://your-elasticsearch-url.es.us-east-1.aws.elastic.cloud
ELASTICSEARCH_API_KEY=your-api-key

# External APIs
SERPAPI_API_KEY=your-serpapi-key
OPENWEATHER_API_KEY=your-openweather-key
GOOGLE_API_KEY=your-gemini-api-key
```

---

## ✅ Setup Checklist

- [ ] Google Cloud SDK installed (`gcloud --version`)
- [ ] Authenticated with GCP (`gcloud auth application-default login`)
- [ ] BigQuery access verified (`bq query "SELECT 1"`)
- [ ] Elasticsearch credentials added to `.env`
- [ ] SerpAPI account created and key obtained
- [ ] OpenWeather API account created and key obtained
- [ ] Google AI Studio API key obtained
- [ ] All API keys tested with example scripts
- [ ] `.env` file created (never commit to Git!)

---

## 📚 Reference Files

- `DATA_SOURCES_GUIDE.md` - Comprehensive data acquisition guide
- `verify_data_sources.py` - Automated verification script
- `apicreds.txt` - TBO API credentials (Module 3)

---

**Next Steps:**
1. Complete setup checklist above
2. Run `python verify_data_sources.py` to validate all connections
3. Create Python client wrappers in `modules/data-sources/`
4. Document any issues in GitHub Issues with `module-4` label
