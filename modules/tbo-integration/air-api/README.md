# TBO Air API Integration

## Purpose
Python client for TBO Air API - handles authentication, flight search, and booking operations.

## Environment Variables

Create `.env` file:

```env
# TBO Air API Credentials
TBO_AIR_AUTH_URL=http://Sharedapi.tektravels.com/SharedData.svc/rest/Authenticate
TBO_AIR_SEARCH_URL=http://api.tektravels.com/BookingEngineService_Air/AirService.svc/rest/Search
TBO_AIR_CLIENT_ID=ApiIntegrationNew
TBO_AIR_USERNAME=Hackathon
TBO_AIR_PASSWORD=Hackathon@1234
```

## Getting Started

### Install Dependencies
```bash
pip install httpx pydantic python-dotenv
```

### Usage Example
```python
from tbo_air_client import TBOAirClient

client = TBOAirClient()

# Authenticate
token = await client.authenticate()

# Search flights
flights = await client.search_flights(
    origin="DXB",
    destination="DEL",
    departure_date="2026-03-15",
    adults=1,
    children=0,
    infants=0
)

# flights is a list of FlightResult objects
for flight in flights:
    print(f"{flight.airline} {flight.flight_number}")
    print(f"  Price: {flight.currency} {flight.price}")
    print(f"  Duration: {flight.duration_minutes} min")
    print(f"  Refundable: {flight.is_refundable}")
```

## Implementation

### tbo_air_client.py
```python
import httpx
import os
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel

class FlightResult(BaseModel):
    """Flight search result"""
    airline: str
    flight_number: str
    origin: str
    destination: str
    departure_time: datetime
    arrival_time: datetime
    duration_minutes: int
    price: float
    currency: str
    is_refundable: bool
    cabin_class: str
    result_index: str  # TBO's ResultIndex for booking

class TBOAirClient:
    """Client for TBO Air API"""
    
    def __init__(self):
        self.auth_url = os.getenv('TBO_AIR_AUTH_URL')
        self.search_url = os.getenv('TBO_AIR_SEARCH_URL')
        self.client_id = os.getenv('TBO_AIR_CLIENT_ID')
        self.username = os.getenv('TBO_AIR_USERNAME')
        self.password = os.getenv('TBO_AIR_PASSWORD')
        self.token = None
        self.token_expiry = None
    
    async def authenticate(self) -> str:
        """Get authentication token"""
        # Check if token is still valid
        if self.token and self.token_expiry:
            if datetime.now() < self.token_expiry:
                return self.token
        
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                self.auth_url,
                json={
                    "ClientId": self.client_id,
                    "UserName": self.username,
                    "Password": self.password,
                    "EndUserIp": "1.1.1.1"
                }
            )
            
            data = response.json()
            if data.get('ResponseStatus') == 1:
                self.token = data['TokenId']
                # Token valid for 24 hours
                from datetime import timedelta
                self.token_expiry = datetime.now() + timedelta(hours=23)
                return self.token
            else:
                raise Exception(f"Auth failed: {data.get('Error', {}).get('ErrorMessage')}")
    
    async def search_flights(
        self,
        origin: str,
        destination: str,
        departure_date: str,  # YYYY-MM-DD
        adults: int = 1,
        children: int = 0,
        infants: int = 0,
        cabin_class: int = 1  # 1=Economy, 2=Premium Eco, 3=Business, 4=First
    ) -> List[FlightResult]:
        """Search for flights"""
        
        # Ensure we have valid token
        token = await self.authenticate()
        
        # Format date for TBO API
        departure_datetime = f"{departure_date}T00:00:00"
        
        request_body = {
            "EndUserIp": "1.1.1.1",
            "TokenId": token,
            "AdultCount": adults,
            "ChildCount": children,
            "InfantCount": infants,
            "DirectFlight": False,
            "OneStopFlight": False,
            "JourneyType": 1,  # 1=OneWay, 2=Return
            "PreferredAirlines": None,
            "Segments": [
                {
                    "Origin": origin,
                    "Destination": destination,
                    "FlightCabinClass": cabin_class,
                    "PreferredDepartureTime": departure_datetime,
                    "PreferredArrivalTime": departure_datetime
                }
            ],
            "Sources": None
        }
        
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                self.search_url,
                json=request_body,
                headers={'Content-Type': 'application/json'}
            )
            
            data = response.json()
            
            # Check response status
            if data.get('ResponseStatus') != 1:
                error_msg = data.get('Error', {}).get('ErrorMessage', 'Unknown error')
                raise Exception(f"Search failed: {error_msg}")
            
            # Parse results
            flights = []
            results = data.get('Results', [[]])[0]
            
            for result in results:
                # Get first segment (origin airport)
                segments = result.get('Segments', [[]])[0]
                if not segments:
                    continue
                
                first_seg = segments[0]
                last_seg = segments[-1]
                
                flight = FlightResult(
                    airline=first_seg.get('Airline', {}).get('AirlineName', 'Unknown'),
                    flight_number=first_seg.get('Airline', {}).get('FlightNumber', ''),
                    origin=first_seg.get('Origin', {}).get('Airport', {}).get('AirportCode', ''),
                    destination=last_seg.get('Destination', {}).get('Airport', {}).get('AirportCode', ''),
                    departure_time=datetime.fromisoformat(first_seg['Origin']['DepTime'].replace('Z', '+00:00')),
                    arrival_time=datetime.fromisoformat(last_seg['Destination']['ArrTime'].replace('Z', '+00:00')),
                    duration_minutes=result.get('Segments', [[]])[0][0].get('Duration', 0),
                    price=result['Fare']['OfferedFare'],
                    currency=result['Fare']['Currency'],
                    is_refundable=result['IsRefundable'],
                    cabin_class='Economy' if cabin_class == 1 else 'Business',
                    result_index=result['ResultIndex']
                )
                flights.append(flight)
            
            return flights
```

## API Reference

**Authentication**
- Endpoint: POST /Authenticate
- Returns: TokenId (valid 24 hours)

**Flight Search**
- Endpoint: POST /Search
- Returns: List of available flights
- Max response time: 60 seconds

## Testing

```bash
# Test authentication and search
python test_tbo_air.py
```

Expected output:
```
✓ Authentication successful
✓ Found 270 flights DXB → DEL
✓ Sample flight: SpiceJet SG123, INR 7,159
```

## Common Issues

**401 Unauthorized**: Check credentials in .env
**Empty results**: Verify IATA codes (DXB, DEL, etc.)
**Timeout**: TBO can take 30-60 seconds for search

## Agent Instructions

Implement TBOAirClient class following the structure above. Key requirements:
- Token caching (avoid re-authenticating every request)
- Async/await for all API calls
- Proper error handling
- Type hints with Pydantic models

Priority: HIGH - Core data source
Estimated Time: 4-6 hours
Dependencies: None (independent module)
