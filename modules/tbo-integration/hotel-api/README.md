# TBO Hotel API Integration

## Purpose
Python client for TBO Hotel API - provides hotel recovery options when flights are delayed/cancelled.

## Environment Variables

Create `.env` file:

```env
# TBO Hotel API Credentials
TBO_HOTEL_BASE_URL=http://api.tbotechnology.in/TBOHolidays_HotelAPI
TBO_HOTEL_USERNAME=hackathontest
TBO_HOTEL_PASSWORD=Hac@98147521
```

## Getting Started

### Install Dependencies
```bash
pip install httpx pydantic python-dotenv
```

### Usage Example
```python
from tbo_hotel_client import TBOHotelClient

client = TBOHotelClient()

# Get city code
city_code = await client.get_city_code("Dubai")

# Search hotels near airport
hotels = await client.search_hotels(
    city_code=city_code,
    checkin="2026-03-15",
    checkout="2026-03-16",
    adults=1
)

# hotels is a list of HotelResult objects
for hotel in hotels[:5]:
    print(f"{hotel.name} - {hotel.rating}★")
    print(f"  Price: {hotel.currency} {hotel.price}")
    print(f"  Distance: {hotel.distance_from_airport}")
```

## Implementation

### tbo_hotel_client.py
```python
import httpx
import base64
import os
from typing import List, Optional
from pydantic import BaseModel

class HotelResult(BaseModel):
    """Hotel search result"""
    hotel_code: str
    name: str
    rating: float
    price: float
    currency: str
    address: str
    distance_from_airport: Optional[str] = None
    amenities: List[str] = []
    image_url: Optional[str] = None

class TBOHotelClient:
    """Client for TBO Hotel API"""
    
    def __init__(self):
        self.base_url = os.getenv('TBO_HOTEL_BASE_URL')
        self.username = os.getenv('TBO_HOTEL_USERNAME')
        self.password = os.getenv('TBO_HOTEL_PASSWORD')
        
        # Create Basic Auth header
        credentials = f"{self.username}:{self.password}"
        encoded = base64.b64encode(credentials.encode()).decode()
        self.headers = {
            'Authorization': f'Basic {encoded}',
            'Content-Type': 'application/json'
        }
    
    async def get_city_code(self, city_name: str) -> str:
        """Get TBO city code from city name"""
        # Common airport cities mapping
        city_codes = {
            'dubai': '115936',
            'delhi': '111143', 
            'mumbai': '146033',
            'bangalore': '89634',
            'chennai': '105772',
            'kolkata': '130088',
            'hyderabad': '123668',
            'ahmedabad': '83128'
        }
        
        city_lower = city_name.lower()
        if city_lower in city_codes:
            return city_codes[city_lower]
        
        # If not in cache, query API
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{self.base_url}/CityList",
                headers=self.headers,
                json={"CountryCode": "IN"}
            )
            
            cities = response.json()
            for city in cities:
                if city_name.lower() in city['CityName'].lower():
                    return city['CityId']
        
        raise ValueError(f"City not found: {city_name}")
    
    async def search_hotels(
        self,
        city_code: str,
        checkin: str,  # YYYY-MM-DD
        checkout: str,  # YYYY-MM-DD
        adults: int = 1,
        children: int = 0,
        rooms: int = 1,
        max_results: int = 10
    ) -> List[HotelResult]:
        """Search for hotels in a city"""
        
        request_body = {
            "CheckIn": checkin,
            "CheckOut": checkout,
            "HotelCodes": None,
            "CityId": city_code,
            "GuestNationality": "IN",
            "NoOfRooms": rooms,
            "RoomGuests": [
                {
                    "NoOfAdults": adults,
                    "NoOfChild": children,
                    "ChildAge": [] if children == 0 else [5] * children
                }
            ] * rooms
        }
        
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                f"{self.base_url}/Search",
                headers=self.headers,
                json=request_body
            )
            
            data = response.json()
            
            hotels = []
            hotel_results = data.get('HotelResult', [])[:max_results]
            
            for hotel_data in hotel_results:
                hotel = HotelResult(
                    hotel_code=hotel_data['HotelCode'],
                    name=hotel_data['HotelName'],
                    rating=hotel_data.get('StarRating', 0),
                    price=hotel_data['Price']['OfferedPrice'],
                    currency=hotel_data['Price']['CurrencyCode'],
                    address=hotel_data.get('HotelAddress', ''),
                    amenities=hotel_data.get('Amenities', [])
                )
                hotels.append(hotel)
            
            return hotels
    
    async def get_airport_hotels(
        self,
        airport_code: str,
        date: str,
        adults: int = 1
    ) -> List[HotelResult]:
        """Get hotels near airport for emergency accommodation"""
        
        # Map airport codes to cities
        airport_cities = {
            'DXB': 'dubai',
            'DEL': 'delhi',
            'BOM': 'mumbai',
            'BLR': 'bangalore',
            'MAA': 'chennai',
            'CCU': 'kolkata',
            'HYD': 'hyderabad',
            'AMD': 'ahmedabad'
        }
        
        city = airport_cities.get(airport_code.upper())
        if not city:
            raise ValueError(f"Airport not supported: {airport_code}")
        
        city_code = await self.get_city_code(city)
        
        # Search for same-day checkin
        from datetime import datetime, timedelta
        checkin_date = datetime.strptime(date, '%Y-%m-%d')
        checkout_date = checkin_date + timedelta(days=1)
        
        return await self.search_hotels(
            city_code=city_code,
            checkin=checkin_date.strftime('%Y-%m-%d'),
            checkout=checkout_date.strftime('%Y-%m-%d'),
            adults=adults,
            max_results=5  # Top 5 hotels near airport
        )
```

## API Reference

**Get City List**
- Endpoint: POST /CityList
- Auth: Basic Auth

**Search Hotels**
- Endpoint: POST /Search
- Returns: List of available hotels with pricing

## Testing

```bash
# Test hotel search
python test_tbo_hotel.py
```

Expected output:
```
✓ Found city code: 115936
✓ Found 2,845 hotels in Dubai
✓ Sample: Rove Downtown Hotel, 4.0★, AED 450
```

## Common Issues

**401 Unauthorized**: Check Basic Auth credentials
**Empty results**: Verify city code exists
**Price not available**: Some hotels need additional room detail request

## Agent Instructions

Implement TBOHotelClient class following the structure above. Key features:
- Basic Auth for all requests
- City code lookup and caching
- Airport-to-city mapping for recovery scenarios
- Filter results to show only top-rated hotels

Priority: MEDIUM - Used for recovery recommendations
Estimated Time: 3-4 hours
Dependencies: None (independent module)
