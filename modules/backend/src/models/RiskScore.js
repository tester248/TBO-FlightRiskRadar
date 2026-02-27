const mongoose = require('mongoose');

// ── Sub-schema: Individual Risk Factor ───────────────────
const riskFactorSchema = new mongoose.Schema(
  {
    score:       { type: Number, required: true, min: 0, max: 100 },
    weight:      { type: Number, required: true, min: 0, max: 1 },
    weightedScore: { type: Number, required: true },  // score * weight
    details:     { type: String, trim: true },
  },
  { _id: false }
);

// ── Main RiskScore Schema ─────────────────────────────────
const riskScoreSchema = new mongoose.Schema(
  {
    flight: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'Flight',
      required: [true, 'Flight reference is required'],
    },
    // ── Composite score (0–100) ───────────────────────────
    overallScore: {
      type:     Number,
      required: true,
      min:      0,
      max:      100,
    },
    riskLevel: {
      type:    String,
      enum:    ['Low', 'Medium', 'High'],
      required: true,
    },
    // ── Weighted factor breakdown ─────────────────────────
    factors: {
      historical: { type: riskFactorSchema, required: true },
      weather:    { type: riskFactorSchema, required: true },
      route:      { type: riskFactorSchema, required: true },
      airline:    { type: riskFactorSchema, required: true },
    },
    // ── AI / plain-English summary ────────────────────────
    summary: {
      type: String,
      trim: true,
    },
    // ── Insurance recommendation ─────────────────────────
    insuranceRecommendation: {
      recommended: { type: Boolean },
      reason:      { type: String, trim: true },
    },
    // ── Metadata ─────────────────────────────────────────
    calculatedAt: {
      type:    Date,
      default: Date.now,
    },
    dataVersion: {
      type:    String,
      default: '1.0',
    },
  },
  {
    timestamps: true,
    toJSON:   { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ── Indexes ──────────────────────────────────────────────
riskScoreSchema.index({ flight: 1 }, { unique: true });
riskScoreSchema.index({ overallScore: 1 });
riskScoreSchema.index({ riskLevel: 1 });

const RiskScore = mongoose.model('RiskScore', riskScoreSchema);

module.exports = RiskScore;
