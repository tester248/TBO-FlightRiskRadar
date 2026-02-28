/**
 * app/api/flight-analysis/route.ts
 *
 * POST /api/flight-analysis
 *
 * Server-side API route that orchestrates:
 *   1. Validate incoming payload
 *   2. Fetch live congestion data from OpenSky (graceful fallback on failure)
 *   3. Run the risk engine with all available signals
 *   4. Return the complete risk assessment
 *
 * Architecture:
 *   - Runs exclusively on the server (App Router route handler)
 *   - No credentials ever leak to the client
 *   - External API calls delegated to lib/ modules
 */

import { NextRequest, NextResponse } from "next/server";
import { fetchOpenSkyCongestion, type BoundingBox } from "@/lib/opensky";
import { calculateRisk, type RiskInput, type RiskAssessment } from "@/lib/riskEngine";

// ─────────────────────────────────────────────────────────
// Request / Response types
// ─────────────────────────────────────────────────────────

/** Expected JSON body from the client */
interface FlightAnalysisRequest {
  /** 0–1 ratio of historical delays (required) */
  historicalDelayRate: number;
  /** 0–100 weather risk score (required) */
  weatherScore: number;
  /** 0–1 route frequency / reliability ratio */
  routeFrequencyScore?: number;
  /** 0–1 airline on-time performance ratio */
  airlinePerformanceScore?: number;
  /** Human-readable weather description */
  weatherDetails?: string;
  /** Optional bounding box to scope OpenSky congestion lookup */
  boundingBox?: BoundingBox;
}

/** Successful response shape */
interface FlightAnalysisResponse {
  status: "success";
  data: {
    riskAssessment: RiskAssessment;
    openSkyAvailable: boolean;
  };
}

/** Error response shape */
interface FlightAnalysisErrorResponse {
  status: "error";
  message: string;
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
    return {
      valid: false,
      error: "historicalDelayRate is required and must be a number between 0 and 1.",
    };
  }

  if (typeof obj.weatherScore !== "number" || obj.weatherScore < 0 || obj.weatherScore > 100) {
    return {
      valid: false,
      error: "weatherScore is required and must be a number between 0 and 100.",
    };
  }

  if (obj.routeFrequencyScore !== undefined) {
    if (typeof obj.routeFrequencyScore !== "number" || obj.routeFrequencyScore < 0 || obj.routeFrequencyScore > 1) {
      return {
        valid: false,
        error: "routeFrequencyScore must be a number between 0 and 1.",
      };
    }
  }

  if (obj.airlinePerformanceScore !== undefined) {
    if (typeof obj.airlinePerformanceScore !== "number" || obj.airlinePerformanceScore < 0 || obj.airlinePerformanceScore > 1) {
      return {
        valid: false,
        error: "airlinePerformanceScore must be a number between 0 and 1.",
      };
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
    // ── 1. Parse & validate ──────────────────────────────
    const body: unknown = await request.json();
    const validation = validateRequest(body);

    if (!validation.valid) {
      return NextResponse.json(
        { status: "error", message: validation.error },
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
    } = validation.data;

    // ── 2. Fetch OpenSky congestion (graceful fallback) ──
    const congestion = await fetchOpenSkyCongestion(boundingBox);
    const openSkyAvailable = congestion !== null;

    if (!openSkyAvailable) {
      console.warn(
        "[flight-analysis] OpenSky congestion data unavailable. " +
          "Proceeding with base risk score only.",
      );
    }

    // ── 3. Assemble risk input ───────────────────────────
    const riskInput: RiskInput = {
      historicalDelayRate,
      weatherScore,
      routeFrequencyScore,
      airlinePerformanceScore,
      weatherDetails,
    };

    // ── 4. Calculate risk (congestion integrated if available)
    const riskAssessment = calculateRisk(
      riskInput,
      congestion?.aircraftCount,
    );

    // ── 5. Respond ───────────────────────────────────────
    return NextResponse.json({
      status: "success",
      data: {
        riskAssessment,
        openSkyAvailable,
      },
    });
  } catch (error: unknown) {
    // Catch-all — never let an unhandled error escape
    const message =
      error instanceof Error ? error.message : "Internal server error";
    console.error(`[flight-analysis] Unhandled error: ${message}`);

    return NextResponse.json(
      { status: "error", message: "An unexpected error occurred." },
      { status: 500 },
    );
  }
}
