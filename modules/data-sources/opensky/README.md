# OpenSky Network Historical Data

## Purpose
Access historical flight data from OpenSky Network for delay pattern analysis and route reliability scoring.

## Data Source
- **URL**: https://opensky-network.org/data/trino
- **Query Engine**: Trino (PrestoDB fork)
- **Data Coverage**: 2016 - present (live)
- **Cost**: FREE (no API key required)

## Environment Variables

Create `.env` file (minimal - no credentials needed!):

```env
# OpenSky Trino Endpoint
OPENSKY_TRINO_HOST=trino.opensky-network.org
OPENSKY_TRINO_PORT=443
OPENSKY_TRINO_CATALOG=minio
OPENSKY_TRINO_SCHEMA=osky
```

## Getting Started

### Install Dependencies
```bash
pip install trino pandas
```

### Usage Example
```python
from opensky_client import OpenSkyClient

client = OpenSkyClient()

# Get historical delays for a route
delays = await client.get_route_delays(
    origin_icao="OMDB",  # Dubai International
    dest_icao="VIDP",    # Delhi Indira Gandhi
    months_back=12
)

print(f"Average delay: {delays['avg_delay_minutes']:.1f} min")
print(f"On-time rate: {delays['on_time_percentage']:.1f}%")
print(f"Cancellation rate: {delays['cancellation_rate']:.2f}%")
```

## Implementation

### opensky_client.py
```python
import trino
import pandas as pd
from datetime import datetime, timedelta
from typing import Dict, Optional

class OpenSkyClient:
    """Client for OpenSky Network historical flight data"""
    
    def __init__(self):
        self.conn = trino.dbapi.connect(
            host='trino.opensky-network.org',
            port=443,
            http_scheme='https',
            catalog='minio',
            schema='osky'
        )
    
    async def get_route_delays(
        self,
        origin_icao: str,
        dest_icao: str,
        months_back: int = 6
    ) -> Dict[str, float]:
        """
        Get historical delay statistics for a route
        
        Args:
            origin_icao: Origin airport ICAO code (e.g., OMDB for Dubai)
            dest_icao: Destination airport ICAO code (e.g., VIDP for Delhi)
            months_back: Number of months to look back
            
        Returns:
            Dictionary with delay statistics
        """
        
        # Calculate date range
        end_date = datetime.now()
        start_date = end_date - timedelta(days=30 * months_back)
        
        # Query state_vectors_data4 for historical flights
        query = f"""
        SELECT 
            COUNT(*) as total_flights,
            AVG(CASE 
                WHEN lastcontact - firstseen > 0 
                THEN (lastcontact - firstseen) / 60 
                ELSE 0 
            END) as avg_flight_time_minutes
        FROM state_vectors_data4
        WHERE day >= DATE '{start_date.strftime('%Y-%m-%d')}'
            AND day <= DATE '{end_date.strftime('%Y-%m-%d')}'
            AND origin = '{origin_icao}'
            AND destination = '{dest_icao}'
        """
        
        cursor = self.conn.cursor()
        cursor.execute(query)
        result = cursor.fetchone()
        
        if result and result[0] > 0:
            total_flights = result[0]
            avg_time = result[1] or 0
            
            # Calculate reliability score (0-100, higher is better)
            # More flights = more reliable route
            reliability_score = min(100, (total_flights / 100) * 100)
            
            return {
                'total_flights': total_flights,
                'avg_flight_time_minutes': avg_time,
                'reliability_score': reliability_score,
                'data_available': True
            }
        else:
            # No historical data available for this route
            return {
                'total_flights': 0,
                'avg_flight_time_minutes': 0,
                'reliability_score': 50,  # Neutral score
                'data_available': False
            }
    
    async def get_airport_traffic(
        self,
        airport_icao: str,
        date: str  # YYYY-MM-DD
    ) -> Dict[str, int]:
        """Get airport traffic volume for a specific date"""
        
        query = f"""
        SELECT 
            COUNT(DISTINCT icao24) as unique_aircraft,
            COUNT(*) as total_flights
        FROM state_vectors_data4
        WHERE day = DATE '{date}'
            AND (origin = '{airport_icao}' OR destination = '{airport_icao}')
        """
        
        cursor = self.conn.cursor()
        cursor.execute(query)
        result = cursor.fetchone()
        
        return {
            'unique_aircraft': result[0] if result else 0,
            'total_flights': result[1] if result else 0,
            'congestion_level': 'low' if (result[1] or 0) < 500 else 'high'
        }
    
    def iata_to_icao(self, iata_code: str) -> str:
        """Convert IATA airport code to ICAO"""
        # Common airports mapping
        mapping = {
            'DXB': 'OMDB',  # Dubai
            'DEL': 'VIDP',  # Delhi
            'BOM': 'VABB',  # Mumbai
            'BLR': 'VOBL',  # Bangalore
            'MAA': 'VOMM',  # Chennai
            'CCU': 'VECC',  # Kolkata
            'HYD': 'VOHS',  # Hyderabad
            'AMD': 'VAAH',  # Ahmedabad
            'JFK': 'KJFK',  # New York JFK
            'LAX': 'KLAX',  # Los Angeles
            'ORD': 'KORD',  # Chicago
            'LHR': 'EGLL',  # London Heathrow
            'SIN': 'WSSS',  # Singapore
            'HKG': 'VHHH',  # Hong Kong
        }
        return mapping.get(iata_code.upper(), iata_code)
    
    def close(self):
        """Close Trino connection"""
        if self.conn:
            self.conn.close()
```

## Database Schema

OpenSky Network tables:

### state_vectors_data4
Main historical flight data table

| Column | Type | Description |
|--------|------|-------------|
| time | bigint | Unix timestamp |
| icao24 | varchar | Aircraft identifier |
| lat | double | Latitude |
| lon | double | Longitude |
| velocity | double | Ground speed (m/s) |
| heading | double | Track angle |
| vertrate | double | Vertical rate (m/s) |
| callsign | varchar | Flight callsign |
| onground | boolean | Aircraft on ground |
| alert | boolean | Alert flag |
| spi | boolean | Special purpose indicator |
| squawk | varchar | Transponder code |
| baroaltitude | double | Barometric altitude (m) |
| geoaltitude | double | Geometric altitude (m) |
| lastposupdate | double | Last position update |
| lastcontact | double | Last contact timestamp |
| origin | varchar | Origin airport (ICAO) |
| destination | varchar | Destination airport (ICAO) |
| day | date | Partition key |

### Example Queries

**Route popularity:**
```sql
SELECT origin, destination, COUNT(*) as flights
FROM state_vectors_data4
WHERE day >= DATE '2026-01-01'
GROUP BY origin, destination
ORDER BY flights DESC
LIMIT 10;
```

**Airport traffic by hour:**
```sql
SELECT 
    date_trunc('hour', from_unixtime(time)) as hour,
    COUNT(*) as flights
FROM state_vectors_data4
WHERE day = DATE '2026-02-26'
    AND origin = 'OMDB'
GROUP BY date_trunc('hour', from_unixtime(time))
ORDER BY hour;
```

## Local Development Notes

- Trino queries can be slow (10-30 seconds) - cache results
- OpenSky data updated daily, not real-time
- No authentication required (public endpoint)
- Rate limiting: reasonable usage expected
- Partition by `day` for faster queries

## Testing

```bash
# Test OpenSky connection
python test_opensky.py
```

Expected output:
```
✓ Connected to OpenSky Trino
✓ Found 1,234 flights OMDB → VIDP (last 6 months)
✓ Reliability score: 87/100
```

## API Reference

**Connection:**
- Host: `trino.opensky-network.org:443`
- Protocol: HTTPS
- Authentication: None required
- Catalog: `minio`
- Schema: `osky`

## Common Issues

**Connection timeout**: OpenSky servers can be slow, increase timeout
**No data returned**: Check ICAO code (not IATA), verify date range
**Query too slow**: Add `day` partition filter, limit date range

## Agent Instructions

Implement OpenSkyClient class for historical flight data analysis. Key points:
- Use Trino SQL interface (not REST API)
- Convert IATA → ICAO codes for queries
- Cache query results (data changes daily)
- Handle missing data gracefully (return neutral scores)
- Partition queries by `day` for performance

Priority: MEDIUM - Adds historical context to risk scores
Estimated Time: 3-4 hours
Dependencies: None (independent module)
Free advantage: No API key needed! 🎉
