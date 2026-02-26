# OpenWeather API Integration

## Purpose
Fetch weather forecasts for flight routes to assess weather-related delay risks.

## Environment Variables

Create `.env` file:

```env
# OpenWeather API
OPENWEATHER_API_KEY=your_api_key_here
OPENWEATHER_BASE_URL=https://api.openweathermap.org/data/2.5
```

## Getting Free API Key

1. Go to https://openweathermap.org/api
2. Sign up for free account
3. Navigate to API keys section
4. Copy your API key
5. **Free tier**: 1,000 calls/day, 5-day forecast

## Getting Started

### Install Dependencies
```bash
pip install httpx python-dotenv
```

### Usage Example
```python
from weather_client import WeatherClient

client = WeatherClient()

# Get weather forecast for flight date
weather = await client.get_flight_weather(
    origin_city="Dubai",
    dest_city="Delhi",
    flight_date="2026-03-15"
)

print(f"Origin weather: {weather['origin']['condition']}")
print(f"Destination weather: {weather['destination']['condition']}")
print(f"Risk level: {weather['risk_level']}")
```

## Implementation

### weather_client.py
```python
import httpx
import os
from datetime import datetime
from typing import Dict, Optional

class WeatherClient:
    """Client for OpenWeather API"""
    
    def __init__(self):
        self.api_key = os.getenv('OPENWEATHER_API_KEY')
        self.base_url = os.getenv('OPENWEATHER_BASE_URL', 'https://api.openweathermap.org/data/2.5')
    
    async def get_forecast(self, city: str, date: str) -> Dict:
        """
        Get weather forecast for a city and date
        
        Args:
            city: City name (e.g., "Dubai")
            date: Target date YYYY-MM-DD
            
        Returns:
            Weather forecast data
        """
        
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"{self.base_url}/forecast",
                params={
                    'q': city,
                    'appid': self.api_key,
                    'units': 'metric'
                }
            )
            
            data = response.json()
            
            if response.status_code != 200:
                return {
                    'available': False,
                    'error': data.get('message', 'API error')
                }
            
            # Find forecast closest to target date
            target_date = datetime.strptime(date, '%Y-%m-%d')
            forecasts = data.get('list', [])
            
            closest_forecast = None
            min_diff = float('inf')
            
            for forecast in forecasts:
                forecast_time = datetime.fromtimestamp(forecast['dt'])
                diff = abs((forecast_time - target_date).total_seconds())
                
                if diff < min_diff:
                    min_diff = diff
                    closest_forecast = forecast
            
            if closest_forecast:
                weather = closest_forecast['weather'][0]
                return {
                    'available': True,
                    'condition': weather['main'],
                    'description': weather['description'],
                    'temp': closest_forecast['main']['temp'],
                    'humidity': closest_forecast['main']['humidity'],
                    'wind_speed': closest_forecast['wind']['speed'],
                    'clouds': closest_forecast['clouds']['all'],
                    'rain': closest_forecast.get('rain', {}).get('3h', 0)
                }
            
            return {'available': False, 'error': 'No forecast data'}
    
    async def get_flight_weather(
        self,
        origin_city: str,
        dest_city: str,
        flight_date: str
    ) -> Dict:
        """
        Get weather for both origin and destination
        Calculate weather risk level
        """
        
        origin_weather = await self.get_forecast(origin_city, flight_date)
        dest_weather = await self.get_forecast(dest_city, flight_date)
        
        # Calculate risk level
        risk_score = 0
        risk_factors = []
        
        # Check origin weather
        if origin_weather.get('available'):
            if origin_weather['condition'] in ['Thunderstorm', 'Snow', 'Tornado']:
                risk_score += 40
                risk_factors.append(f"Severe weather at origin: {origin_weather['condition']}")
            elif origin_weather['condition'] in ['Rain', 'Drizzle', 'Fog']:
                risk_score += 20
                risk_factors.append(f"Poor weather at origin: {origin_weather['condition']}")
            
            if origin_weather['wind_speed'] > 10:  # m/s
                risk_score += 15
                risk_factors.append(f"High winds at origin: {origin_weather['wind_speed']}m/s")
        
        # Check destination weather
        if dest_weather.get('available'):
            if dest_weather['condition'] in ['Thunderstorm', 'Snow', 'Tornado']:
                risk_score += 40
                risk_factors.append(f"Severe weather at destination: {dest_weather['condition']}")
            elif dest_weather['condition'] in ['Rain', 'Drizzle', 'Fog']:
                risk_score += 20
                risk_factors.append(f"Poor weather at destination: {dest_weather['condition']}")
            
            if dest_weather['wind_speed'] > 10:
                risk_score += 15
                risk_factors.append(f"High winds at destination: {dest_weather['wind_speed']}m/s")
        
        # Determine risk level
        if risk_score >= 60:
            risk_level = 'high'
        elif risk_score >= 30:
            risk_level = 'medium'
        else:
            risk_level = 'low'
        
        return {
            'origin': origin_weather,
            'destination': dest_weather,
            'risk_score': min(100, risk_score),
            'risk_level': risk_level,
            'risk_factors': risk_factors
        }
    
    def get_city_from_airport(self, airport_code: str) -> str:
        """Convert airport code to city name for weather API"""
        mapping = {
            'DXB': 'Dubai',
            'DEL': 'Delhi',
            'BOM': 'Mumbai',
            'BLR': 'Bangalore',
            'MAA': 'Chennai',
            'CCU': 'Kolkata',
            'HYD': 'Hyderabad',
            'AMD': 'Ahmedabad',
            'JFK': 'New York',
            'LAX': 'Los Angeles',
            'ORD': 'Chicago',
            'LHR': 'London',
            'SIN': 'Singapore',
            'HKG': 'Hong Kong',
        }
        return mapping.get(airport_code.upper(), airport_code)
```

## API Endpoints

### 5-Day Forecast
```
GET /forecast?q={city}&appid={API_KEY}&units=metric
```

**Response:**
```json
{
  "list": [
    {
      "dt": 1709000000,
      "main": {
        "temp": 28.5,
        "humidity": 65
      },
      "weather": [
        {
          "main": "Clear",
          "description": "clear sky"
        }
      ],
      "wind": {
        "speed": 3.5
      },
      "clouds": {
        "all": 10
      }
    }
  ]
}
```

## Weather Risk Scoring

```python
Risk Score = Weather Conditions + Wind Speed
- Thunderstorm/Snow/Tornado: +40 points
- Rain/Drizzle/Fog: +20 points
- Wind speed > 10 m/s: +15 points

Risk Levels:
- Low: 0-29 points
- Medium: 30-59 points
- High: 60+ points
```

## Local Development Notes

- Free tier: 1,000 API calls/day
- 5-day forecast (data every 3 hours)
- Cache forecasts (update every 6 hours)
- Graceful fallback if quota exceeded

## Testing

```bash
# Test weather API
python test_weather.py
```

Expected output:
```
✓ Connected to OpenWeather API
✓ Dubai weather: Clear sky, 28°C
✓ Delhi weather: Partly cloudy, 22°C
✓ Overall risk: LOW
```

## Common Issues

**401 Unauthorized**: Check OPENWEATHER_API_KEY
**429 Too Many Requests**: Free tier limit reached (1,000/day)
**City not found**: Use major city names matching airport

## Agent Instructions

Implement WeatherClient class for weather-based risk assessment. Key features:
- Fetch 5-day forecast for origin and destination
- Parse forecast closest to flight date
- Calculate weather risk score (0-100)
- Map airport codes to city names
- Cache results to avoid quota exhaustion

Priority: HIGH - Critical for risk assessment
Estimated Time: 2-3 hours
Dependencies: None (independent module)
Cost: FREE (1,000 calls/day)
