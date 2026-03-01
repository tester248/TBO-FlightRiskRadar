/**
 * Recent Flights API
 * Returns user's recent flight searches and monitored flights
 * In demo mode, returns sample flights
 * In production, would fetch from database
 */

import { NextRequest } from 'next/server'
import { successResponse, errorResponse } from '@/lib/api-response'

export const dynamic = 'force-dynamic'

interface Flight {
  id: string
  airline: string
  code: string
  origin: string
  destination: string
  date: string
  time: string
  risk: number
  riskLabel: string
  riskVariant: 'success' | 'warning' | 'danger'
  price?: number
  currency?: string
}

/**
 * GET /api/user/recent-flights
 * Returns recent flights for the authenticated user
 */
export async function GET(request: NextRequest) {
  try {
    // In production, fetch from database based on user ID
    // For demo mode, return sample flights
    const userId = request.headers.get('x-user-id')
    const isDemo = request.headers.get('x-demo-mode') === 'true'

    // Sample flights for demo
    // In production, this would be: SELECT * FROM flights WHERE user_id = ? ORDER BY created_at DESC LIMIT 10
    const recentFlights: Flight[] = [
      {
        id: '1',
        airline: 'Emirates',
        code: 'EK203',
        origin: 'DXB',
        destination: 'DEL',
        date: '2026-03-02', // Tomorrow
        time: '08:20',
        risk: 34,
        riskLabel: 'Moderate',
        riskVariant: 'warning',
        price: 1850,
        currency: 'AED',
      },
      {
        id: '2',
        airline: 'Air India',
        code: 'AI115',
        origin: 'DEL',
        destination: 'LHR',
        date: '2026-03-06',
        time: '02:05',
        risk: 11,
        riskLabel: 'Low',
        riskVariant: 'success',
        price: 45000,
        currency: 'INR',
      },
      {
        id: '3',
        airline: 'British Airways',
        code: 'BA178',
        origin: 'LHR',
        destination: 'JFK',
        date: '2026-03-15',
        time: '11:30',
        risk: 8,
        riskLabel: 'Low',
        riskVariant: 'success',
        price: 850,
        currency: 'GBP',
      },
    ]

    return successResponse({
      flights: recentFlights,
      count: recentFlights.length,
      isDemoData: isDemo,
    })
  } catch (error) {
    console.error('[Recent Flights API] Error:', error)
    return errorResponse('Failed to fetch recent flights', 500)
  }
}

/**
 * POST /api/user/recent-flights
 * Save a flight search to user's history
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate required fields
    if (!body.airline || !body.code || !body.origin || !body.destination) {
      return errorResponse('Missing required flight information', 400)
    }

    // In production, save to database:
    // INSERT INTO flights (user_id, airline, code, origin, destination, ...) VALUES (?, ?, ...)
    
    // For demo, just acknowledge
    return successResponse({
      message: 'Flight saved to history',
      flight: body,
    })
  } catch (error) {
    console.error('[Recent Flights API] Save error:', error)
    return errorResponse('Failed to save flight', 500)
  }
}
