/**
 * lib/riskEngine.ts
 *
 * Core risk scoring engine for TravelGuardian AI.
 *
 * Pure computation — no network calls, no database access.
 * All external data must be fetched upstream and passed in as arguments.
 *
 * Risk Score = Σ(factor_score × factor_weight) + congestionScore
 * Capped at 100.
 *
 * Weights:
 *   Historical delay / cancellation rate  →  0.40
 *   Weather conditions                    →  0.30
 *   Route reliability / frequency         →  0.20
 *   Airline on-time performance           →  0.10
 *
 * Congestion score is additive (0–15) and comes from OpenSky aircraft density.
 */

// ─────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────

/** Individual risk factor details */
export interface RiskFactor {
  /** Raw score 0–100 for this factor */
  score: number;
  /** Weight applied to this factor (0–1) */
  weight: number;
  /** Weighted contribution to overall score */
  weightedScore: number;
  /** Human-readable context about this factor */
  details: string;
}

/** Full risk assessment output */
export interface RiskAssessment {
  /** Composite risk score (0–100) */
  overallScore: number;
  /** Categorical risk label */
  riskLevel: "Low" | "Medium" | "High";
  /** Breakdown of individual risk factors */
  factors: RiskFactors;
  /** Congestion details (null when OpenSky was unavailable) */
  congestion: CongestionRiskDetail | null;
  /** Plain-language summary */
  summary: string;
  /** Insurance recommendation */
  insuranceRecommendation: InsuranceRecommendation;
  /** When this assessment was computed */
  calculatedAt: string;
}

/** All named risk factors */
export interface RiskFactors {
  historical: RiskFactor;
  weather: RiskFactor;
  route: RiskFactor;
  airline: RiskFactor;
}

/** Congestion contribution metadata */
export interface CongestionRiskDetail {
  /** Number of aircraft detected by OpenSky */
  aircraftCount: number;
  /** Additive points contributed by congestion (0–15) */
  congestionScore: number;
}

/** Insurance advice bundled with the assessment */
export interface InsuranceRecommendation {
  recommended: boolean;
  reason: string;
}

/** Input data for a risk calculation */
export interface RiskInput {
  /** 0–1 ratio of historical delay/cancellations */
  historicalDelayRate: number;
  /** 0–100 weather risk score (higher = worse) */
  weatherScore: number;
  /** 0–1 route frequency / reliability ratio */
  routeFrequencyScore: number;
  /** 0–1 airline on-time performance ratio */
  airlinePerformanceScore: number;
  /** Human-readable note about weather conditions */
  weatherDetails?: string;
}

// ─────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────

const RISK_WEIGHTS = {
  historical: 0.4,
  weather: 0.3,
  route: 0.2,
  airline: 0.1,
} as const;

const RISK_LEVELS: ReadonlyArray<{
  min: number;
  max: number;
  label: RiskAssessment["riskLevel"];
}> = [
  { min: 0, max: 29, label: "Low" },
  { min: 30, max: 69, label: "Medium" },
  { min: 70, max: 100, label: "High" },
];

/** Maximum possible risk score */
const MAX_SCORE = 100;

// ─────────────────────────────────────────────────────────
// Congestion risk (STEP 2)
// ─────────────────────────────────────────────────────────

/**
 * Converts an aircraft count into an additive risk modifier.
 *
 * | Aircraft Count | Score |
 * |----------------|-------|
 * | < 50           | 0     |
 * | 50–99          | 5     |
 * | 100–199        | 10    |
 * | 200+           | 15    |
 *
 * @param aircraftCount  Number of aircraft observed in the region.
 * @returns              Additive risk score (0–15).
 */
export function calculateCongestionRisk(aircraftCount: number): number {
  if (aircraftCount < 50) return 0;
  if (aircraftCount < 100) return 5;
  if (aircraftCount < 200) return 10;
  return 15;
}

// ─────────────────────────────────────────────────────────
// Core risk calculation
// ─────────────────────────────────────────────────────────

/**
 * Computes a full risk assessment from structured inputs.
 *
 * @param input           Factor data collected upstream.
 * @param aircraftCount   Aircraft count from OpenSky (undefined = unavailable).
 * @returns               Complete risk assessment with breakdown.
 */
export function calculateRisk(
  input: RiskInput,
  aircraftCount?: number,
): RiskAssessment {
  // ── Build individual factors ──────────────────────────
  const factors: RiskFactors = {
    historical: buildFactor(
      Math.round(input.historicalDelayRate * 100),
      RISK_WEIGHTS.historical,
      `Historical delay rate: ${(input.historicalDelayRate * 100).toFixed(1)}%`,
    ),
    weather: buildFactor(
      input.weatherScore,
      RISK_WEIGHTS.weather,
      input.weatherDetails ?? "Weather data not provided",
    ),
    route: buildFactor(
      Math.round((1 - input.routeFrequencyScore) * 100),
      RISK_WEIGHTS.route,
      `Route reliability: ${(input.routeFrequencyScore * 100).toFixed(1)}%`,
    ),
    airline: buildFactor(
      Math.round((1 - input.airlinePerformanceScore) * 100),
      RISK_WEIGHTS.airline,
      `Airline on-time rate: ${(input.airlinePerformanceScore * 100).toFixed(1)}%`,
    ),
  };

  // ── Sum weighted scores ───────────────────────────────
  const baseScore =
    factors.historical.weightedScore +
    factors.weather.weightedScore +
    factors.route.weightedScore +
    factors.airline.weightedScore;

  // ── Congestion modifier (additive) ────────────────────
  let congestion: CongestionRiskDetail | null = null;

  if (aircraftCount !== undefined) {
    const congestionScore = calculateCongestionRisk(aircraftCount);
    congestion = { aircraftCount, congestionScore };
  }

  const congestionAdder = congestion?.congestionScore ?? 0;

  // ── Final score, capped at 100 ────────────────────────
  const overallScore = Math.min(
    Math.round(baseScore + congestionAdder),
    MAX_SCORE,
  );

  const riskLevel = getRiskLevel(overallScore);

  return {
    overallScore,
    riskLevel,
    factors,
    congestion,
    summary: buildSummary(overallScore, riskLevel, factors, congestion),
    insuranceRecommendation: getInsuranceRecommendation(overallScore),
    calculatedAt: new Date().toISOString(),
  };
}

// ─────────────────────────────────────────────────────────
// Private helpers
// ─────────────────────────────────────────────────────────

/** Clamp and assemble a single risk factor */
function buildFactor(
  rawScore: number,
  weight: number,
  details: string,
): RiskFactor {
  const score = Math.min(Math.max(Math.round(rawScore), 0), 100);
  return {
    score,
    weight,
    weightedScore: Math.round(score * weight * 10) / 10,
    details,
  };
}

/** Map overall score to a risk level label */
function getRiskLevel(score: number): RiskAssessment["riskLevel"] {
  for (const level of RISK_LEVELS) {
    if (score >= level.min && score <= level.max) return level.label;
  }
  return "High";
}

/** Build a human-readable summary string */
function buildSummary(
  score: number,
  level: RiskAssessment["riskLevel"],
  factors: RiskFactors,
  congestion: CongestionRiskDetail | null,
): string {
  // Identify the dominant risk driver
  const dominantName = (
    Object.entries(factors) as [string, RiskFactor][]
  ).sort((a, b) => b[1].weightedScore - a[1].weightedScore)[0][0];

  const advice =
    level === "High"
      ? "Travel insurance is strongly recommended."
      : level === "Medium"
        ? "Consider purchasing travel insurance."
        : "Risk appears low — insurance is optional.";

  const congestionNote =
    congestion !== null
      ? ` Airspace congestion added ${congestion.congestionScore} points (${congestion.aircraftCount} aircraft).`
      : "";

  return `Overall risk: ${score}/100 (${level}). Primary driver: ${dominantName}.${congestionNote} ${advice}`;
}

/** Derive insurance recommendation from overall score */
function getInsuranceRecommendation(score: number): InsuranceRecommendation {
  if (score >= 70) {
    return {
      recommended: true,
      reason:
        "High disruption probability. Travel insurance is strongly recommended to cover delays, cancellations, and rebooking costs.",
    };
  }
  if (score >= 30) {
    return {
      recommended: true,
      reason: "Moderate disruption risk. Travel insurance is advisable.",
    };
  }
  return {
    recommended: false,
    reason: "Low risk detected. Travel insurance is optional.",
  };
}
