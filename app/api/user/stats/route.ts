/**
 * Dashboard Stats API
 * Returns user statistics and metrics
 */

import { NextRequest } from 'next/server'
import { successResponse, errorResponse } from '@/lib/api-response'

export const dynamic = 'force-dynamic'

interface DashboardStats {
  flightsMonitored: number
  avgRiskScore: number
  activeAlerts: number
  tripsThisYear: number
  upcomingTrips: number
}

/**
 * GET /api/user/stats
 * Returns dashboard statistics for the user
 */
export async function GET(request: NextRequest) {
  try {
    const userId = request.headers.get('x-user-id')
    const isDemo = request.headers.get('x-demo-mode') === 'true'

    // In production, calculate from database:
    // SELECT COUNT(*) FROM flights WHERE user_id = ?
    // SELECT AVG(risk_score) FROM flights WHERE user_id = ? AND date >= NOW()
    // etc.

    // For demo mode, return realistic stats
    const stats: DashboardStats = {
      flightsMonitored: 8,
      avgRiskScore: 24,
      activeAlerts: 1,
      tripsThisYear: 12,
      upcomingTrips: 3,
    }

    return successResponse({
      stats,
      isDemoData: isDemo,
    })
  } catch (error) {
    console.error('[Dashboard Stats API] Error:', error)
    return errorResponse('Failed to fetch statistics', 500)
  }
}
