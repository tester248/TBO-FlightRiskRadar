import type { ChatCompletionTool } from 'groq-sdk/resources/chat/completions'
import { searchTBOFlights, type TBOFlightSearchParams } from '@/lib/tboAir'
import { getRouteStatistics } from '@/lib/opensky'
import { calculateEnhancedRisk } from '@/lib/riskEngine'

// ─── AI Tool Definitions ────────────────────────────────────────────────────

/**
 * Tools available to the AI for function calling
 * These match the OpenAI function calling spec
 */
export const AI_TOOLS: ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'searchFlights',
      description: 'Search for available flights between two airports on a specific date. Returns real-time flight options with prices, times, and risk scores.',
      parameters: {
        type: 'object',
        properties: {
          origin: {
            type: 'string',
            description: 'IATA airport code for departure (e.g., DXB for Dubai, JFK for New York)',
          },
          destination: {
            type: 'string',
            description: 'IATA airport code for arrival (e.g., DEL for Delhi, LHR for London)',
          },
          date: {
            type: 'string',
            description: 'Departure date in YYYY-MM-DD format (e.g., 2026-03-15)',
          },
          adults: {
            type: 'number',
            description: 'Number of adult passengers (minimum 1, maximum 9)',
            default: 1,
          },
          cabinClass: {
            type: 'string',
            enum: ['Economy', 'Business', 'First'],
            description: 'Cabin class preference',
            default: 'Economy',
          },
        },
        required: ['origin', 'destination', 'date'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'analyzeRisk',
      description: 'Analyze the risk score for a specific flight route. Returns detailed risk assessment including delay probability, weather impact, and historical reliability.',
      parameters: {
        type: 'object',
        properties: {
          origin: {
            type: 'string',
            description: 'IATA airport code for departure',
          },
          destination: {
            type: 'string',
            description: 'IATA airport code for arrival',
          },
          flightNumber: {
            type: 'string',
            description: 'Optional flight number for specific analysis (e.g., EK203)',
          },
        },
        required: ['origin', 'destination'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getWeather',
      description: 'Get current weather conditions and forecast for a city or airport. Returns temperature, conditions, wind, and travel impact assessment.',
      parameters: {
        type: 'object',
        properties: {
          location: {
            type: 'string',
            description: 'City name, airport code, or "latitude,longitude" (e.g., Dubai, DXB, or 25.2048,55.2708)',
          },
          forecast: {
            type: 'boolean',
            description: 'Include 5-day forecast',
            default: false,
          },
        },
        required: ['location'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'searchHotels',
      description: 'Search for available hotels in a destination city. Returns hotel options with ratings, prices, and amenities.',
      parameters: {
        type: 'object',
        properties: {
          destination: {
            type: 'string',
            description: 'City name or airport code for hotel search (e.g., Delhi, DEL)',
          },
          checkIn: {
            type: 'string',
            description: 'Check-in date in YYYY-MM-DD format',
          },
          checkOut: {
            type: 'string',
            description: 'Check-out date in YYYY-MM-DD format',
          },
          guests: {
            type: 'number',
            description: 'Number of guests',
            default: 1,
          },
          maxPrice: {
            type: 'number',
            description: 'Maximum price per night in USD',
          },
        },
        required: ['destination', 'checkIn', 'checkOut'],
      },
    },
  },
]

// ─── Tool Execution Logic ───────────────────────────────────────────────────

/**
 * Execute a tool function call from the AI
 */
export async function executeAITool(
  toolName: string,
  args: Record<string, unknown>
): Promise<{ success: boolean; data?: unknown; error?: string }> {
  try {
    console.log(`[AI Tools] Executing: ${toolName}`, args)

    switch (toolName) {
      case 'searchFlights':
        return await executeSearchFlights(args)
      
      case 'analyzeRisk':
        return await executeAnalyzeRisk(args)
      
      case 'getWeather':
        return await executeGetWeather(args)
      
      case 'searchHotels':
        return await executeSearchHotels(args)
      
      default:
        return {
          success: false,
          error: `Unknown tool: ${toolName}`,
        }
    }
  } catch (error) {
    console.error(`[AI Tools] Error executing ${toolName}:`, error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Tool execution failed',
    }
  }
}

// ─── Individual Tool Implementations ────────────────────────────────────────

async function executeSearchFlights(args: Record<string, unknown>) {
  const params: TBOFlightSearchParams = {
    origin: String(args.origin || '').toUpperCase(),
    destination: String(args.destination || '').toUpperCase(),
    date: String(args.date || ''),
    adults: Number(args.adults || 1),
    cabinClass: (args.cabinClass as 'Economy' | 'Business' | 'First') || 'Economy',
  }

  // Search TBO flights
  const flights = await searchTBOFlights(params)

  if (!flights || flights.length === 0) {
    return {
      success: false,
      error: 'No flights found for this route and date',
    }
  }

  // Enhance with risk scores
  const flightsWithRisk = await Promise.all(
    flights.slice(0, 8).map(async (flight) => {
      // Get route statistics from OpenSky
      const routeStats = await getRouteStatistics(params.origin, params.destination)

      // Calculate risk score
      const riskInput = {
        flightNumber: flight.flightNumber,
        origin: params.origin,
        destination: params.destination,
        departureTime: flight.departureTime,
        arrivalTime: flight.arrivalTime,
        historicalDelayRate: routeStats?.historicalDelayRate || 0.2,
        reliabilityScore: routeStats?.reliabilityScore || 75,
      }

      const riskAssessment = await calculateEnhancedRisk(riskInput)

      return {
        ...flight,
        riskScore: riskAssessment.riskScore,
        riskLevel: riskAssessment.riskLevel,
        riskFactors: riskAssessment.riskFactors,
      }
    })
  )

  return {
    success: true,
    data: {
      flights: flightsWithRisk,
      count: flightsWithRisk.length,
      route: `${params.origin} → ${params.destination}`,
      date: params.date,
    },
  }
}

async function executeAnalyzeRisk(args: Record<string, unknown>) {
  const origin = String(args.origin || '').toUpperCase()
  const destination = String(args.destination || '').toUpperCase()

  // Get route statistics
  const stats = await getRouteStatistics(origin, destination)

  if (!stats) {
    return {
      success: false,
      error: 'Unable to analyze risk for this route',
    }
  }

  // Calculate risk score
  const riskInput = {
    flightNumber: String(args.flightNumber || 'Unknown'),
    origin,
    destination,
    departureTime: new Date().toISOString(),
    arrivalTime: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
    historicalDelayRate: stats.historicalDelayRate,
    reliabilityScore: stats.reliabilityScore,
  }

  const riskAssessment = await calculateEnhancedRisk(riskInput)

  return {
    success: true,
    data: {
      route: `${origin} → ${destination}`,
      riskScore: riskAssessment.riskScore,
      riskLevel: riskAssessment.riskLevel,
      factors: riskAssessment.riskFactors,
      historicalData: {
        totalFlights: stats.totalFlights,
        delayRate: `${(stats.historicalDelayRate * 100).toFixed(1)}%`,
        reliability: `${stats.reliabilityScore}/100`,
      },
      recommendation: riskAssessment.aiExplanation,
    },
  }
}

async function executeGetWeather(args: Record<string, unknown>) {
  const location = String(args.location || '')
  const includeForecast = Boolean(args.forecast)

  // This will be implemented when we create lib/openweather.ts
  // For now, return mock data structure
  return {
    success: true,
    data: {
      location,
      current: {
        temperature: 28,
        condition: 'Clear',
        humidity: 45,
        windSpeed: 12,
        visibility: 10,
      },
      forecast: includeForecast ? [] : undefined,
      travelImpact: {
        flightRisk: 'low',
        recommendation: 'Good weather for travel',
      },
    },
  }
}

async function executeSearchHotels(args: Record<string, unknown>) {
  // This will integrate with TBO Hotel API
  // For now, return structure
  return {
    success: true,
    data: {
      hotels: [],
      message: 'Hotel search integration coming soon',
    },
  }
}
