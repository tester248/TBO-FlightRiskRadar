const mongoose = require('mongoose');

// ── Sub-schema: Airport ──────────────────────────────────
const airportSchema = new mongoose.Schema(
  {
    iataCode: {
      type:      String,
      required:  [true, 'IATA code is required'],
      uppercase: true,
      trim:      true,
      minlength: 3,
      maxlength: 4,
    },
    city:      { type: String, trim: true },
    country:   { type: String, trim: true },
    latitude:  { type: Number, min: -90,  max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
  },
  { _id: false }
);

// ── Sub-schema: Weather Snapshot ─────────────────────────
const weatherSnapshotSchema = new mongoose.Schema(
  {
    temperature: { type: Number },           // °C
    humidity:    { type: Number, min: 0, max: 100 },  // %
    windSpeed:   { type: Number, min: 0 },   // km/h
    visibility:  { type: Number, min: 0 },   // km
    condition:   { type: String, trim: true },
    fetchedAt:   { type: Date, default: Date.now },
  },
  { _id: false }
);

// ── Main Flight Schema ────────────────────────────────────
const flightSchema = new mongoose.Schema(
  {
    flightNumber: {
      type:      String,
      required:  [true, 'Flight number is required'],
      uppercase: true,
      trim:      true,
      match:     [/^[A-Z]{2}\d{1,4}$/, 'Invalid flight number format (e.g. AA1234)'],
    },
    airline: {
      name: { type: String, required: true, trim: true },
      iata: { type: String, uppercase: true, trim: true },
      icao: { type: String, uppercase: true, trim: true },
    },
    origin:      { type: airportSchema, required: [true, 'Origin is required'] },
    destination: { type: airportSchema, required: [true, 'Destination is required'] },
    scheduledDeparture: {
      type:     Date,
      required: [true, 'Scheduled departure is required'],
    },
    scheduledArrival: {
      type:     Date,
      required: [true, 'Scheduled arrival is required'],
    },
    actualDeparture: { type: Date },
    actualArrival:   { type: Date },
    status: {
      type:    String,
      enum:    ['scheduled', 'active', 'landed', 'cancelled', 'diverted', 'delayed'],
      default: 'scheduled',
    },
    aircraft: {
      model:        { type: String, trim: true },
      registration: { type: String, trim: true },
    },
    weatherAtOrigin:      { type: weatherSnapshotSchema },
    weatherAtDestination: { type: weatherSnapshotSchema },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref:  'User',
    },
    riskScore: {
      type: mongoose.Schema.Types.ObjectId,
      ref:  'RiskScore',
    },
  },
  {
    timestamps: true,
    toJSON:   { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ── Virtual: flight duration in minutes ──────────────────
flightSchema.virtual('durationMinutes').get(function () {
  if (!this.scheduledDeparture || !this.scheduledArrival) return null;
  return Math.round((this.scheduledArrival - this.scheduledDeparture) / 60000);
});

// ── Virtual: actual delay in minutes ─────────────────────
flightSchema.virtual('delayMinutes').get(function () {
  if (!this.actualDeparture || !this.scheduledDeparture) return null;
  return Math.round((this.actualDeparture - this.scheduledDeparture) / 60000);
});

// ── Indexes ──────────────────────────────────────────────
flightSchema.index({ flightNumber: 1, scheduledDeparture: 1 });
flightSchema.index({ 'origin.iataCode': 1 });
flightSchema.index({ 'destination.iataCode': 1 });
flightSchema.index({ status: 1 });
flightSchema.index({ scheduledDeparture: 1 });

const Flight = mongoose.model('Flight', flightSchema);

module.exports = Flight;
