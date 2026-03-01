/**
 * OpenWeather API Integration
 * Free tier: 1,000 calls/day, 5-day forecast
 * Docs: https://openweathermap.org/api
 */

const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY
const BASE_URL = 'https://api.openweathermap.org/data/2.5'

// ─── Types ──────────────────────────────────────────────────────────────────

export interface WeatherConditions {
  temperature: number // Celsius
  condition: string // "Clear", "Clouds", "Rain", etc.
  description: string // "few clouds", "light rain"
  humidity: number // percentage
  windSpeed: number // m/s
  visibility: number // meters
  pressure: number // hPa
  timestamp: string // ISO 8601
  icon: string // weather icon code
}

export interface WeatherForecast {
  location: {
    city: string
    country: string
    lat: number
    lon: number
  }
  current: WeatherConditions
  forecast: WeatherConditions[]
}

interface OpenWeatherResponse {
  coord?: { lon: number; lat: number }
  weather: Array<{
    id: number
    main: string // Clear, Clouds, Rain, Snow
    description: string
    icon: string
  }>
  main: {
    temp: number // Kelvin
    feels_like: number
    temp_min: number
    temp_max: number
    pressure: number
    humidity: number
  }
  visibility: number
  wind: {
    speed: number
    deg: number
  }
  dt: number // Unix timestamp
  sys?: {
    country: string
  }
  name?: string
}

interface ForecastResponse {
  list: Array<{
    dt: number
    main: {
      temp: number
      temp_min: number
      temp_max: number
      pressure: number
      humidity: number
    }
    weather: Array<{
      id: number
      main: string
      description: string
      icon: string
    }>
    wind: {
      speed: number
      deg: number
    }
    visibility: number
    dt_txt: string
  }>
  city: {
    name: string
    country: string
    coord: { lat: number; lon: number }
  }
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function kelvinToCelsius(kelvin: number): number {
  return Math.round((kelvin - 273.15) * 10) / 10
}

function parseWeatherConditions(data: OpenWeatherResponse | ForecastResponse['list'][0]): WeatherConditions {
  const weather = data.weather[0]
  const main = data.main
  const wind = data.wind

  return {
    temperature: kelvinToCelsius(main.temp),
    condition: weather.main,
    description: weather.description,
    humidity: main.humidity,
    windSpeed: Math.round(wind.speed * 10) / 10,
    visibility: data.visibility,
    pressure: main.pressure,
    timestamp: new Date(data.dt * 1000).toISOString(),
    icon: weather.icon,
  }
}

// ─── Airport Coordinates ────────────────────────────────────────────────────
// Major airports for flight risk analysis

const AIRPORT_COORDS: Record<string, { lat: number; lon: number; name: string; city: string }> = {
  // Middle East
  DXB: { lat: 25.2532, lon: 55.3657, name: 'Dubai International', city: 'Dubai' },
  AUH: { lat: 24.4330, lon: 54.6511, name: 'Abu Dhabi International', city: 'Abu Dhabi' },
  DOH: { lat: 25.2731, lon: 51.6080, name: 'Hamad International', city: 'Doha' },
  
  // India
  DEL: { lat: 28.5562, lon: 77.1000, name: 'Indira Gandhi International', city: 'New Delhi' },
  BOM: { lat: 19.0896, lon: 72.8681, name: 'Chhatrapati Shivaji', city: 'Mumbai' },
  BLR: { lat: 13.1986, lon: 77.7066, name: 'Kempegowda International', city: 'Bangalore' },
  
  // Europe
  LHR: { lat: 51.4700, lon: -0.4543, name: 'Heathrow', city: 'London' },
  CDG: { lat: 49.0097, lon: 2.5479, name: 'Charles de Gaulle', city: 'Paris' },
  FRA: { lat: 50.0379, lon: 8.5622, name: 'Frankfurt', city: 'Frankfurt' },
  
  // North America
  JFK: { lat: 40.6413, lon: -73.7781, name: 'John F Kennedy', city: 'New York' },
  LAX: { lat: 33.9416, lon: -118.4085, name: 'Los Angeles International', city: 'Los Angeles' },
  ORD: { lat: 41.9742, lon: -87.9073, name: "O'Hare International", city: 'Chicago' },
  
  // Asia-Pacific
  SIN: { lat: 1.3644, lon: 103.9915, name: 'Changi', city: 'Singapore' },
  HKG: { lat: 22.3080, lon: 113.9185, name: 'Hong Kong International', city: 'Hong Kong' },
  NRT: { lat: 35.7720, lon: 140.3929, name: 'Narita International', city: 'Tokyo' },
}

// ─── API Functions ──────────────────────────────────────────────────────────

/**
 * Check if OpenWeather API is configured
 */
export function isOpenWeatherAvailable(): boolean {
  return !!OPENWEATHER_API_KEY && OPENWEATHER_API_KEY !== 'your_api_key_here'
}

/**
 * Get current weather for an airport by IATA code
 */
export async function getAirportWeather(iataCode: string): Promise<WeatherConditions | null> {
  if (!isOpenWeatherAvailable()) {
    console.warn('[OpenWeather] API key not configured')
    return null
  }

  const coords = AIRPORT_COORDS[iataCode.toUpperCase()]
  if (!coords) {
    console.warn(`[OpenWeather] Unknown airport code: ${iataCode}`)
    return null
  }

  try {
    const url = `${BASE_URL}/weather?lat=${coords.lat}&lon=${coords.lon}&appid=${OPENWEATHER_API_KEY}`
    const response = await fetch(url, { next: { revalidate: 1800 } }) // Cache 30 min

    if (!response.ok) {
      console.error(`[OpenWeather] API error: ${response.status}`)
      return null
    }

    const data: OpenWeatherResponse = await response.json()
    return parseWeatherConditions(data)
  } catch (error) {
    console.error('[OpenWeather] Error fetching weather:', error)
    return null
  }
}

/**
 * Get 5-day forecast for an airport
 */
export async function getAirportForecast(iataCode: string): Promise<WeatherForecast | null> {
  if (!isOpenWeatherAvailable()) {
    console.warn('[OpenWeather] API key not configured')
    return null
  }

  const coords = AIRPORT_COORDS[iataCode.toUpperCase()]
  if (!coords) {
    console.warn(`[OpenWeather] Unknown airport code: ${iataCode}`)
    return null
  }

  try {
    const url = `${BASE_URL}/forecast?lat=${coords.lat}&lon=${coords.lon}&appid=${OPENWEATHER_API_KEY}`
    const response = await fetch(url, { next: { revalidate: 3600 } }) // Cache 1 hour

    if (!response.ok) {
      console.error(`[OpenWeather] API error: ${response.status}`)
      return null
    }

    const data: ForecastResponse = await response.json()
    const current = await getAirportWeather(iataCode)

    return {
      location: {
        city: coords.city,
        country: data.city.country,
        lat: coords.lat,
        lon: coords.lon,
      },
      current: current || parseWeatherConditions(data.list[0]),
      forecast: data.list.slice(0, 12).map(parseWeatherConditions), // Next 3 days (8 per day)
    }
  } catch (error) {
    console.error('[OpenWeather] Error fetching forecast:', error)
    return null
  }
}

/**
 * Calculate weather risk score (0-100)
 * Used for flight risk analysis
 */
export function calculateWeatherRisk(weather: WeatherConditions): number {
  let risk = 0

  // Poor visibility
  if (weather.visibility < 1000) risk += 40
  else if (weather.visibility < 5000) risk += 20
  else if (weather.visibility < 10000) risk += 10

  // Adverse weather conditions
  if (weather.condition === 'Thunderstorm') risk += 30
  else if (weather.condition === 'Snow') risk += 25
  else if (weather.condition === 'Rain') risk += 15
  else if (weather.condition === 'Drizzle') risk += 8
  else if (weather.condition === 'Fog' || weather.condition === 'Mist') risk += 20

  // High winds
  if (weather.windSpeed > 15) risk += 20 // >54 km/h
  else if (weather.windSpeed > 10) risk += 10 // >36 km/h

  // Extreme temperatures (operational issues)
  if (weather.temperature < -20 || weather.temperature > 45) risk += 15

  return Math.min(risk, 100)
}

/**
 * Get weather summary for multiple airports
 */
export async function getBulkAirportWeather(iataCodes: string[]): Promise<Map<string, WeatherConditions | null>> {
  const results = new Map<string, WeatherConditions | null>()
  
  // Fetch in parallel
  await Promise.all(
    iataCodes.map(async (code) => {
      const weather = await getAirportWeather(code)
      results.set(code.toUpperCase(), weather)
    })
  )

  return results
}
