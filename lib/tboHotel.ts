/**
 * TBO Hotel API Integration
 * Credentials from TBO Hackathon
 * Base URL: http://api.tbotechnology.in/TBOHolidays_HotelAPI
 */

const TBO_HOTEL_BASE_URL = process.env.TBO_HOTEL_BASE_URL || 'http://api.tbotechnology.in/TBOHolidays_HotelAPI'
const TBO_HOTEL_USERNAME = process.env.TBO_HOTEL_USERNAME
const TBO_HOTEL_PASSWORD = process.env.TBO_HOTEL_PASSWORD

// ─── Types ──────────────────────────────────────────────────────────────────

export interface HotelSearchRequest {
  cityCode: string // IATA code or city name
  checkIn: string // YYYY-MM-DD
  checkOut: string // YYYY-MM-DD
  adults: number
  children?: number
  rooms?: number
  nationality?: string // Country code (e.g., "IN", "AE")
  currency?: string // "INR", "USD", "AED"
  maxResults?: number
}

export interface Hotel {
  hotelCode: string
  hotelName: string
  address: string
  city: string
  countryCode: string
  rating: number // Star rating (1-5)
  minPrice: number
  currency: string
  imageUrl?: string
  amenities: string[]
  latitude?: number
  longitude?: number
  distanceFromAirport?: number // km
  refundable: boolean
  cancellationPolicy: string
}

export interface HotelSearchResults {
  hotels: Hotel[]
  totalCount: number
  searchId: string
  timestamp: string
}

interface TBOHotelRequest {
  CheckInDate: string
  CheckOutDate: string
  CityId: string
  GuestNationality: string
  NoOfRooms: number
  RoomGuests: Array<{
    NoOfAdults: number
    NoOfChild: number
    ChildAge: number[] | null
  }>
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Map IATA codes to TBO city codes
 * This is a simplified mapping - in production, use TBO's city search API
 */
const IATA_TO_CITY_CODE: Record<string, string> = {
  // Middle East
  DXB: '69419', // Dubai
  AUH: '69550', // Abu Dhabi
  DOH: '68663', // Doha
  
  // India
  DEL: '74014', // New Delhi
  BOM: '73974', // Mumbai
  BLR: '73944', // Bangalore
  PNQ: '73987', // Pune
  
  // Europe
  LHR: '51930', // London
  CDG: '52197', // Paris
  FRA: '51984', // Frankfurt
  
  // North America
  JFK: '124304', // New York
  LAX: '124466', // Los Angeles
  ORD: '124536', // Chicago
  
  // Asia-Pacific
  SIN: '94775', // Singapore
  HKG: '72358', // Hong Kong
  NRT: '77484', // Tokyo
}

/**
 * Format date to TBO format (YYYY-MM-DD)
 */
function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// ─── API Functions ──────────────────────────────────────────────────────────

/**
 * Check if TBO Hotel API is configured
 */
export function isTBOHotelAvailable(): boolean {
  return !!(TBO_HOTEL_USERNAME && TBO_HOTEL_PASSWORD && TBO_HOTEL_BASE_URL)
}

/**
 * Authenticate with TBO Hotel API
 * Returns session token for subsequent requests
 */
async function authenticateTBOHotel(): Promise<string | null> {
  if (!isTBOHotelAvailable()) {
    console.warn('[TBO Hotel] Credentials not configured')
    return null
  }

  try {
    const url = `${TBO_HOTEL_BASE_URL}/Authenticate`
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ClientId: 'ApiIntegrationNew',
        UserName: TBO_HOTEL_USERNAME,
        Password: TBO_HOTEL_PASSWORD,
        EndUserIp: '127.0.0.1',
      }),
      next: { revalidate: 3600 }, // Cache token for 1 hour
    })

    if (!response.ok) {
      console.error(`[TBO Hotel] Auth failed: ${response.status}`)
      return null
    }

    const data = await response.json()
    if (data.Status === 1 && data.TokenId) {
      return data.TokenId
    }

    console.error('[TBO Hotel] Auth response invalid:', data)
    return null
  } catch (error) {
    console.error('[TBO Hotel] Authentication error:', error)
    return null
  }
}

/**
 * Search hotels near an airport or city
 */
export async function searchHotels(params: HotelSearchRequest): Promise<HotelSearchResults | null> {
  if (!isTBOHotelAvailable()) {
    console.warn('[TBO Hotel] API not configured')
    return null
  }

  // Authenticate first
  const token = await authenticateTBOHotel()
  if (!token) {
    console.error('[TBO Hotel] Authentication failed')
    return null
  }

  // Map IATA code to city code if needed
  const cityCode = IATA_TO_CITY_CODE[params.cityCode.toUpperCase()] || params.cityCode

  // Build request
  const tboRequest: TBOHotelRequest = {
    CheckInDate: formatDate(params.checkIn),
    CheckOutDate: formatDate(params.checkOut),
    CityId: cityCode,
    GuestNationality: params.nationality || 'IN',
    NoOfRooms: params.rooms || 1,
    RoomGuests: [
      {
        NoOfAdults: params.adults,
        NoOfChild: params.children || 0,
        ChildAge: null,
      },
    ],
  }

  try {
    const url = `${TBO_HOTEL_BASE_URL}/HotelSearch`
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(tboRequest),
      next: { revalidate: 1800 }, // Cache results 30 min
    })

    if (!response.ok) {
      console.error(`[TBO Hotel] Search failed: ${response.status}`)
      return null
    }

    const data = await response.json()
    
    // Parse TBO response (structure varies by API version)
    const hotels: Hotel[] = []
    const hotelResults = data.HotelResult || data.Hotels || []

    for (const hotel of hotelResults.slice(0, params.maxResults || 10)) {
      hotels.push({
        hotelCode: hotel.HotelCode || hotel.Id,
        hotelName: hotel.HotelName || 'Unknown Hotel',
        address: hotel.HotelAddress || '',
        city: hotel.HotelCityName || params.cityCode,
        countryCode: hotel.CountryCode || '',
        rating: hotel.StarRating || 0,
        minPrice: hotel.Price?.PublishedPrice || hotel.MinRate || 0,
        currency: params.currency || hotel.Price?.CurrencyCode || 'INR',
        imageUrl: hotel.HotelPicture || hotel.Images?.[0]?.Url,
        amenities: hotel.Facilities || [],
        latitude: hotel.Latitude,
        longitude: hotel.Longitude,
        distanceFromAirport: undefined, // Calculate if coords available
        refundable: hotel.IsRefundable || false,
        cancellationPolicy: hotel.CancellationPolicy || 'Standard cancellation applies',
      })
    }

    return {
      hotels,
      totalCount: hotels.length,
      searchId: data.TraceId || Date.now().toString(),
      timestamp: new Date().toISOString(),
    }
  } catch (error) {
    console.error('[TBO Hotel] Search error:', error)
    return null
  }
}

/**
 * Find hotels near an airport for flight disruption recovery
 * Automatically searches for today/tomorrow
 */
export async function findRecoveryHotels(
  airportCode: string,
  adults: number = 1,
): Promise<HotelSearchResults | null> {
  const today = new Date()
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)

  return searchHotels({
    cityCode: airportCode,
    checkIn: formatDate(today),
    checkOut: formatDate(tomorrow),
    adults,
    rooms: 1,
    maxResults: 5,
    nationality: 'IN',
    currency: 'INR',
  })
}

/**
 * Get hotel details (for booking flow)
 */
export async function getHotelDetails(hotelCode: string): Promise<Hotel | null> {
  // This would call TBO's HotelDetails endpoint
  // For now, return null (implement when needed for booking)
  console.warn('[TBO Hotel] getHotelDetails not implemented yet')
  return null
}

/**
 * Calculate distance between two coordinates (Haversine formula)
 */
function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371 // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}
