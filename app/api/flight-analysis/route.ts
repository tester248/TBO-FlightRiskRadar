/**
 * app/api/flight-analysis/route.ts
 *
 * POST /api/flight-analysis
 *
 * Server-side API route that orchestrates:
 *   1. Validate incoming payload (including enhanced fields)
 *   2. Fetch live congestion data from OpenSky (graceful fallback)
 *   3. Run the enhanced risk engine with all signals
 *   4. Return the complete enhanced risk assessment
 */

import { NextRequest, NextResponse } from "next/server";
import { fetchOpenSkyCongestion, type BoundingBox } from "@/lib/opensky";
import {
  calculateEnhancedRisk,
  type EnhancedRiskInput,
  type EnhancedRiskAssessment,
  type RefundabilityLevel,
} from "@/lib/riskEngine";

// ─────────────────────────────────────────────────────────
// Request / Response types
// ─────────────────────────────────────────────────────────

interface FlightAnalysisRequest {
  historicalDelayRate: number;
  weatherScore: number;
  routeFrequencyScore?: number;
  airlinePerformanceScore?: number;
  weatherDetails?: string;
  boundingBox?: BoundingBox;
  /** Enhanced fields */
  refundability?: RefundabilityLevel;
  durationMinutes?: number;
  layoverMinutes?: number;
  isRedEye?: boolean;
}

interface FlightAnalysisResponse {
  success: true;
  data: {
    riskAssessment: EnhancedRiskAssessment;
    openSkyAvailable: boolean;
  };
  timestamp: string;
}

interface FlightAnalysisErrorResponse {
  success: false;
  error: string;
  timestamp: string;
}

// ─────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────

function validateRequest(
  body: unknown,
): { valid: true; data: FlightAnalysisRequest } | { valid: false; error: string } {
  if (typeof body !== "object" || body === null) {
    return { valid: false, error: "Request body must be a JSON object." };
  }

  const obj = body as Record<string, unknown>;

  if (typeof obj.historicalDelayRate !== "number" || obj.historicalDelayRate < 0 || obj.historicalDelayRate > 1) {
    return { valid: false, error: "historicalDelayRate is required and must be a number between 0 and 1." };
  }

  if (typeof obj.weatherScore !== "number" || obj.weatherScore < 0 || obj.weatherScore > 100) {
    return { valid: false, error: "weatherScore is required and must be a number between 0 and 100." };
  }

  if (obj.routeFrequencyScore !== undefined) {
    if (typeof obj.routeFrequencyScore !== "number" || obj.routeFrequencyScore < 0 || obj.routeFrequencyScore > 1) {
      return { valid: false, error: "routeFrequencyScore must be a number between 0 and 1." };
    }
  }

  if (obj.airlinePerformanceScore !== undefined) {
    if (typeof obj.airlinePerformanceScore !== "number" || obj.airlinePerformanceScore < 0 || obj.airlinePerformanceScore > 1) {
      return { valid: false, error: "airlinePerformanceScore must be a number between 0 and 1." };
    }
  }

  if (obj.refundability !== undefined) {
    if (!["full", "partial", "none"].includes(obj.refundability as string)) {
      return { valid: false, error: "refundability must be 'full', 'partial', or 'none'." };
    }
  }

  if (obj.durationMinutes !== undefined) {
    if (typeof obj.durationMinutes !== "number" || obj.durationMinutes < 0) {
      return { valid: false, error: "durationMinutes must be a non-negative number." };
    }
  }

  if (obj.layoverMinutes !== undefined) {
    if (typeof obj.layoverMinutes !== "number" || obj.layoverMinutes < 0) {
      return { valid: false, error: "layoverMinutes must be a non-negative number." };
    }
  }

  return { valid: true, data: obj as unknown as FlightAnalysisRequest };
}

// ─────────────────────────────────────────────────────────
// Route handler
// ─────────────────────────────────────────────────────────

export async function POST(
  request: NextRequest,
): Promise<NextResponse<FlightAnalysisResponse | FlightAnalysisErrorResponse>> {
  try {
    const body: unknown = await request.json();
    const validation = validateRequest(body);

    if (!validation.valid) {
      return NextResponse.json(
        { success: false, error: validation.error, timestamp: new Date().toISOString() },
        { status: 400 },
      );
    }

    const {
      historicalDelayRate,
      weatherScore,
      routeFrequencyScore = 0.5,
      airlinePerformanceScore = 0.7,
      weatherDetails,
      boundingBox,
      refundability,
      durationMinutes,
      layoverMinutes,
      isRedEye,
    } = validation.data;

    // Fetch OpenSky congestion (graceful fallback)
    const congestion = await fetchOpenSkyCongestion(boundingBox);
    const openSkyAvailable = congestion !== null;

    if (!openSkyAvailable) {
      console.warn("[flight-analysis] OpenSky congestion data unavailable. Proceeding with base risk score only.");
    }

    // Assemble enhanced risk input
    const riskInput: EnhancedRiskInput = {
      historicalDelayRate,
      weatherScore,
      routeFrequencyScore,
      airlinePerformanceScore,
      weatherDetails,
      refundability,
      durationMinutes,
      layoverMinutes,
      isRedEye,
    };

    // Calculate enhanced risk
    const riskAssessment = calculateEnhancedRisk(riskInput, congestion?.aircraftCount);

    return NextResponse.json({
      success: true,
      data: { riskAssessment, openSkyAvailable },
      timestamp: new Date().toISOString(),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error";
    console.error(`[flight-analysis] Unhandled error: ${message}`);

    return NextResponse.json(
      { success: false, error: "An unexpected error occurred.", timestamp: new Date().toISOString() },
      { status: 500 },
    );
  }
}
