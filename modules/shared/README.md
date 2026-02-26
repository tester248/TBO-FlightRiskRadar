# Shared Module

## Purpose
Common types, utilities, and configuration shared across all modules.

## Structure

```
shared/
├── types/
│   ├── flight.py          # Flight-related types
│   ├── hotel.py           # Hotel-related types
│   └── response.py        # API response types
├── utils/
│   ├── logger.py          # Logging configuration
│   ├── cache.py           # Simple caching utilities
│   └── validators.py      # Input validation
└── config/
    └── settings.py        # Global configuration
```

## Usage

### Types

```python
from shared.types.flight import FlightRequest, FlightResponse, RiskScore

# Use in your module
request = FlightRequest(
    origin="DXB",
    destination="DEL",
    date="2026-03-15",
    passengers=1
)
```

### Logger

```python
from shared.utils.logger import get_logger

logger = get_logger(__name__)
logger.info("Processing flight search")
logger.error("API call failed", exc_info=True)
```

### Cache

```python
from shared.utils.cache import simple_cache

@simple_cache(ttl=3600)  # Cache for 1 hour
async def expensive_api_call():
    return await some_api.fetch_data()
```

## Implementation Files

### shared/types/flight.py
```python
from pydantic import BaseModel, Field
from datetime import datetime
from typing import List, Optional

class FlightRequest(BaseModel):
    """Flight search request"""
    origin: str = Field(..., min_length=3, max_length=3, description="IATA origin code")
    destination: str = Field(..., min_length=3, max_length=3, description="IATA destination code")
    date: str = Field(..., pattern=r'^\d{4}-\d{2}-\d{2}$', description="Departure date YYYY-MM-DD")
    passengers: int = Field(1, ge=1, le=9, description="Number of passengers")
    cabin_class: int = Field(1, ge=1, le=4, description="1=Economy, 2=Premium, 3=Business, 4=First")

class RiskFactor(BaseModel):
    """Individual risk factor"""
    name: str
    score: int = Field(..., ge=0, le=100)
    description: str
    severity: str = Field(..., pattern=r'^(low|medium|high)$')

class RiskScore(BaseModel):
    """Overall risk assessment"""
    overall_score: int = Field(..., ge=0, le=100)
    level: str = Field(..., pattern=r'^(low|medium|high)$')
    factors: List[RiskFactor]
    recommendation: str

class Flight(BaseModel):
    """Flight result"""
    airline: str
    flight_number: str
    origin: str
    destination: str
    departure_time: datetime
    arrival_time: datetime
    duration_minutes: int
    price: float
    currency: str
    cabin_class: str
    is_refundable: bool
    risk_score: Optional[RiskScore] = None

class FlightResponse(BaseModel):
    """Complete flight search response"""
    request_id: str
    timestamp: datetime
    flights: List[Flight]
    search_params: FlightRequest
```

### shared/types/hotel.py
```python
from pydantic import BaseModel
from typing import List, Optional

class Hotel(BaseModel):
    """Hotel result"""
    hotel_code: str
    name: str
    rating: float
    price: float
    currency: str
    address: str
    distance_from_airport: Optional[str] = None
    amenities: List[str] = []
    image_url: Optional[str] = None
    booking_url: Optional[str] = None

class HotelRecoveryResponse(BaseModel):
    """Hotel recovery recommendations"""
    reason: str
    hotels: List[Hotel]
    total_cost_estimate: float
    currency: str
```

### shared/utils/logger.py
```python
import logging
import sys
from datetime import datetime

def get_logger(name: str) -> logging.Logger:
    """Get configured logger instance"""
    
    logger = logging.getLogger(name)
    
    if not logger.handlers:
        logger.setLevel(logging.INFO)
        
        # Console handler
        handler = logging.StreamHandler(sys.stdout)
        handler.setLevel(logging.INFO)
        
        # Format: [2026-02-26 10:30:45] [INFO] [module.name] Message
        formatter = logging.Formatter(
            '[%(asctime)s] [%(levelname)s] [%(name)s] %(message)s',
            datefmt='%Y-%m-%d %H:%M:%S'
        )
        handler.setFormatter(formatter)
        
        logger.addHandler(handler)
    
    return logger
```

### shared/utils/cache.py
```python
import functools
import time
from typing import Any, Callable

def simple_cache(ttl: int = 300):
    """
    Simple in-memory cache decorator
    
    Args:
        ttl: Time to live in seconds (default 5 minutes)
    """
    def decorator(func: Callable) -> Callable:
        cache = {}
        
        @functools.wraps(func)
        async def wrapper(*args, **kwargs):
            # Create cache key from function args
            key = str(args) + str(kwargs)
            current_time = time.time()
            
            # Check cache
            if key in cache:
                result, timestamp = cache[key]
                if current_time - timestamp < ttl:
                    return result
            
            # Call function and cache result
            result = await func(*args, **kwargs)
            cache[key] = (result, current_time)
            
            # Clean old entries (simple cleanup)
            cache_keys = list(cache.keys())
            for k in cache_keys:
                _, ts = cache[k]
                if current_time - ts >= ttl:
                    del cache[k]
            
            return result
        
        return wrapper
    return decorator
```

### shared/utils/validators.py
```python
import re
from datetime import datetime, timedelta

def validate_iata_code(code: str) -> bool:
    """Validate IATA airport code (3 letters)"""
    return bool(re.match(r'^[A-Z]{3}$', code.upper()))

def validate_date_format(date_str: str) -> bool:
    """Validate date format YYYY-MM-DD"""
    try:
        datetime.strptime(date_str, '%Y-%m-%d')
        return True
    except ValueError:
        return False

def validate_future_date(date_str: str, max_days_ahead: int = 365) -> bool:
    """Check if date is in the future and within allowed range"""
    try:
        date = datetime.strptime(date_str, '%Y-%m-%d')
        today = datetime.now().date()
        max_date = today + timedelta(days=max_days_ahead)
        
        return today <= date.date() <= max_date
    except ValueError:
        return False

def sanitize_string(text: str, max_length: int = 100) -> str:
    """Sanitize user input string"""
    # Remove special characters, limit length
    sanitized = re.sub(r'[^\w\s-]', '', text)
    return sanitized[:max_length].strip()
```

### shared/config/settings.py
```python
import os
from dotenv import load_dotenv

load_dotenv()

class Settings:
    """Global application settings"""
    
    # Environment
    DEBUG = os.getenv('DEBUG', 'false').lower() == 'true'
    ENV = os.getenv('ENV', 'development')
    
    # Server
    HOST = os.getenv('HOST', '0.0.0.0')
    PORT = int(os.getenv('PORT', 8000))
    
    # CORS
    CORS_ORIGINS = os.getenv('CORS_ORIGINS', 'http://localhost:3000').split(',')
    
    # TBO API
    TBO_AIR_AUTH_URL = os.getenv('TBO_AIR_AUTH_URL', '')
    TBO_AIR_SEARCH_URL = os.getenv('TBO_AIR_SEARCH_URL', '')
    TBO_AIR_CLIENT_ID = os.getenv('TBO_AIR_CLIENT_ID', '')
    TBO_AIR_USERNAME = os.getenv('TBO_AIR_USERNAME', '')
    TBO_AIR_PASSWORD = os.getenv('TBO_AIR_PASSWORD', '')
    
    TBO_HOTEL_BASE_URL = os.getenv('TBO_HOTEL_BASE_URL', '')
    TBO_HOTEL_USERNAME = os.getenv('TBO_HOTEL_USERNAME', '')
    TBO_HOTEL_PASSWORD = os.getenv('TBO_HOTEL_PASSWORD', '')
    
    # External APIs
    GOOGLE_API_KEY = os.getenv('GOOGLE_API_KEY', '')
    OPENWEATHER_API_KEY = os.getenv('OPENWEATHER_API_KEY', '')
    
    # Cache settings
    CACHE_TTL = int(os.getenv('CACHE_TTL', 3600))
    
    # Risk thresholds
    RISK_HIGH_THRESHOLD = int(os.getenv('RISK_HIGH_THRESHOLD', 70))
    RISK_MEDIUM_THRESHOLD = int(os.getenv('RISK_MEDIUM_THRESHOLD', 40))

settings = Settings()
```

## Installing Shared Module

From any module, install in development mode:

```bash
# From backend or any module
pip install -e ../shared
```

Or add to requirements.txt:
```
../shared
```

## Testing

```python
# Test imports
from shared.types.flight import FlightRequest
from shared.utils.logger import get_logger
from shared.config.settings import settings

# All imports should work without errors
```

## Agent Instructions

Create the shared module structure with common types and utilities. This enables:
- Type consistency across modules
- Centralized configuration
- Reusable utility functions
- Consistent logging

Priority: MEDIUM - Helps other modules but not blocking
Estimated Time: 2-3 hours
Dependencies: None
