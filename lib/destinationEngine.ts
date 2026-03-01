/**
 * lib/destinationEngine.ts
 *
 * Destination Intelligence engine — provides safety scores, emergency contacts,
 * transportation suggestions, cultural tips, and weather-based advisories
 * for airports/countries worldwide.
 *
 * All data is deterministic (static dataset). No external API calls.
 * In production, this would be backed by a real database.
 */

import type {
  DestinationInsight,
  EmergencyContact,
  TransportSuggestion,
  WeatherCondition,
} from "@/types";

// ─────────────────────────────────────────────────────────
// Static datasets
// ─────────────────────────────────────────────────────────

interface CountryProfile {
  country: string;
  flag: string;
  safetyScore: number;
  emergencyContacts: EmergencyContact[];
  culturalTips: string[];
}

const countryProfiles: Record<string, CountryProfile> = {
  IN: {
    country: "India",
    flag: "🇮🇳",
    safetyScore: 62,
    emergencyContacts: [
      { service: "Police", number: "100", notes: "Available 24/7" },
      { service: "Ambulance", number: "102" },
      { service: "Fire", number: "101" },
      { service: "Tourist Helpline", number: "1363", notes: "Multi-language support" },
    ],
    culturalTips: [
      "Remove shoes before entering temples and homes.",
      "Dress modestly at religious sites — cover shoulders and knees.",
      "Tipping 10% is customary at restaurants.",
      "Avoid tap water; stick to bottled or filtered water.",
      "Bargaining is expected at street markets, not in malls.",
    ],
  },
  GB: {
    country: "United Kingdom",
    flag: "🇬🇧",
    safetyScore: 82,
    emergencyContacts: [
      { service: "Emergency (all)", number: "999" },
      { service: "Non-emergency police", number: "101" },
      { service: "NHS Direct", number: "111", notes: "Medical advice line" },
    ],
    culturalTips: [
      "Queue etiquette is taken seriously — always wait in line.",
      "Tipping 10–15% is customary at sit-down restaurants.",
      "The Tube (London Underground) uses contactless payment.",
      "Stand on the right side of escalators in London.",
    ],
  },
  US: {
    country: "United States",
    flag: "🇺🇸",
    safetyScore: 75,
    emergencyContacts: [
      { service: "Emergency (all)", number: "911" },
      { service: "Poison Control", number: "1-800-222-1222" },
      { service: "Non-emergency police", number: "311" },
    ],
    culturalTips: [
      "Tipping 18–20% is standard at restaurants and for taxi rides.",
      "Sales tax is added at checkout (not included in displayed prices).",
      "TSA screening may include shoe removal; allow extra time.",
      "Right turns on red lights are generally permitted unless posted.",
    ],
  },
  AE: {
    country: "United Arab Emirates",
    flag: "🇦🇪",
    safetyScore: 91,
    emergencyContacts: [
      { service: "Police", number: "999" },
      { service: "Ambulance", number: "998" },
      { service: "Fire", number: "997" },
      { service: "Tourist Police", number: "800-2626", notes: "Dubai & Abu Dhabi" },
    ],
    culturalTips: [
      "Dress modestly in public — avoid overly revealing clothing.",
      "Alcohol is only permitted in licensed venues and hotels.",
      "Public displays of affection should be kept to a minimum.",
      "Friday is the weekly day of rest; many businesses close.",
      "Photographing government buildings is prohibited.",
    ],
  },
  JP: {
    country: "Japan",
    flag: "🇯🇵",
    safetyScore: 93,
    emergencyContacts: [
      { service: "Police", number: "110" },
      { service: "Ambulance / Fire", number: "119" },
      { service: "Japan Helpline", number: "0570-000-911", notes: "English-speaking" },
    ],
    culturalTips: [
      "Bow when greeting — a slight nod is sufficient for tourists.",
      "Remove shoes before entering homes, temples, and many restaurants.",
      "Tipping is not customary and can be considered rude.",
      "Speak quietly on public transport; phone calls are discouraged.",
      "Cash is still king — many places don't accept cards.",
    ],
  },
  DE: {
    country: "Germany",
    flag: "🇩🇪",
    safetyScore: 85,
    emergencyContacts: [
      { service: "Police", number: "110" },
      { service: "Ambulance / Fire", number: "112" },
      { service: "Medical on-call", number: "116-117" },
    ],
    culturalTips: [
      "Punctuality is highly valued — arrive on time.",
      "Many shops are closed on Sundays.",
      "Cash (Bargeld) is preferred at many restaurants and shops.",
      "Recycling is mandatory — separate your waste.",
    ],
  },
  SG: {
    country: "Singapore",
    flag: "🇸🇬",
    safetyScore: 95,
    emergencyContacts: [
      { service: "Police", number: "999" },
      { service: "Ambulance / Fire", number: "995" },
      { service: "Non-emergency", number: "1800-255-0000" },
    ],
    culturalTips: [
      "Chewing gum is banned — don't bring it into the country.",
      "Fines for littering can be substantial ($300+).",
      "Tipping is not expected; a 10% service charge is standard.",
      "The MRT (subway) is efficient and covers the entire island.",
    ],
  },
  TH: {
    country: "Thailand",
    flag: "🇹🇭",
    safetyScore: 68,
    emergencyContacts: [
      { service: "Police", number: "191" },
      { service: "Tourist Police", number: "1155", notes: "English-speaking" },
      { service: "Ambulance", number: "1669" },
    ],
    culturalTips: [
      "The Thai monarchy is deeply revered — never disrespect it.",
      "Remove shoes before entering temples.",
      "The 'wai' (palms together bow) is the traditional greeting.",
      "Bargain at markets, but keep it friendly and respectful.",
    ],
  },
};

interface AirportInfo {
  iata: string;
  city: string;
  countryCode: string;
  airport: string;
  timezone: string;
  topAlternatives: string[];
}

const airportDatabase: Record<string, AirportInfo> = {
  DEL: {
    iata: "DEL",
    city: "New Delhi",
    countryCode: "IN",
    airport: "Indira Gandhi International (DEL)",
    timezone: "IST (UTC+5:30)",
    topAlternatives: ["BOM", "BLR", "HYD"],
  },
  BOM: {
    iata: "BOM",
    city: "Mumbai",
    countryCode: "IN",
    airport: "Chhatrapati Shivaji Maharaj International (BOM)",
    timezone: "IST (UTC+5:30)",
    topAlternatives: ["DEL", "GOI", "PNQ"],
  },
  LHR: {
    iata: "LHR",
    city: "London",
    countryCode: "GB",
    airport: "Heathrow Airport (LHR)",
    timezone: "GMT (UTC+0)",
    topAlternatives: ["LGW", "STN", "LTN"],
  },
  JFK: {
    iata: "JFK",
    city: "New York",
    countryCode: "US",
    airport: "John F. Kennedy International (JFK)",
    timezone: "EST (UTC-5)",
    topAlternatives: ["EWR", "LGA"],
  },
  DXB: {
    iata: "DXB",
    city: "Dubai",
    countryCode: "AE",
    airport: "Dubai International (DXB)",
    timezone: "GST (UTC+4)",
    topAlternatives: ["AUH", "SHJ"],
  },
  NRT: {
    iata: "NRT",
    city: "Tokyo",
    countryCode: "JP",
    airport: "Narita International Airport (NRT)",
    timezone: "JST (UTC+9)",
    topAlternatives: ["HND", "KIX"],
  },
  HND: {
    iata: "HND",
    city: "Tokyo",
    countryCode: "JP",
    airport: "Haneda Airport (HND)",
    timezone: "JST (UTC+9)",
    topAlternatives: ["NRT", "KIX"],
  },
  FRA: {
    iata: "FRA",
    city: "Frankfurt",
    countryCode: "DE",
    airport: "Frankfurt Airport (FRA)",
    timezone: "CET (UTC+1)",
    topAlternatives: ["MUC", "DUS", "CGN"],
  },
  SIN: {
    iata: "SIN",
    city: "Singapore",
    countryCode: "SG",
    airport: "Changi Airport (SIN)",
    timezone: "SGT (UTC+8)",
    topAlternatives: ["KUL", "JHB"],
  },
  BKK: {
    iata: "BKK",
    city: "Bangkok",
    countryCode: "TH",
    airport: "Suvarnabhumi Airport (BKK)",
    timezone: "ICT (UTC+7)",
    topAlternatives: ["DMK", "CNX"],
  },
};

const transportByCity: Record<string, TransportSuggestion[]> = {
  DEL: [
    { type: "Metro", name: "Airport Express Line", description: "Direct metro link to New Delhi station (20 min)", estimatedCost: "₹60 ($0.70)" },
    { type: "Taxi", name: "Prepaid Taxi", description: "Government-approved prepaid taxi booth in arrivals", estimatedCost: "₹400–800 ($5–10)" },
    { type: "Rideshare", name: "Uber / Ola", description: "Available at dedicated pickup zones outside Terminal 3", estimatedCost: "₹300–600 ($4–7)" },
  ],
  LHR: [
    { type: "Train", name: "Heathrow Express", description: "Non-stop to Paddington station (15 min)", estimatedCost: "£25 ($32)" },
    { type: "Tube", name: "Piccadilly Line", description: "London Underground — cheapest option (50 min to central)", estimatedCost: "£5.50 ($7)" },
    { type: "Coach", name: "National Express", description: "Coach services to multiple UK destinations", estimatedCost: "£6–30 ($8–38)" },
  ],
  JFK: [
    { type: "Train", name: "AirTrain + LIRR", description: "AirTrain to Jamaica Station, then LIRR to Penn Station", estimatedCost: "$15–18" },
    { type: "Taxi", name: "Yellow Cab", description: "Flat rate to Manhattan ($52 + tolls + tip)", estimatedCost: "$70–85" },
    { type: "Rideshare", name: "Uber / Lyft", description: "Available curbside; surge pricing during peak hours", estimatedCost: "$55–90" },
  ],
  DXB: [
    { type: "Metro", name: "Dubai Metro Red Line", description: "Connects Terminals 1 & 3 to central Dubai (30 min)", estimatedCost: "AED 6–15 ($2–4)" },
    { type: "Taxi", name: "RTA Taxi", description: "Metered taxis available at all terminals", estimatedCost: "AED 60–120 ($16–33)" },
    { type: "Bus", name: "RTA Airport Bus", description: "Multiple routes connecting to downtown and Deira", estimatedCost: "AED 5 ($1.40)" },
  ],
  NRT: [
    { type: "Train", name: "Narita Express (N'EX)", description: "Direct to Tokyo Station / Shinjuku (60 min)", estimatedCost: "¥3,250 ($22)" },
    { type: "Bus", name: "Airport Limousine Bus", description: "Comfortable buses to major hotels and stations", estimatedCost: "¥3,200 ($21)" },
    { type: "Rideshare", name: "Japan Taxi App", description: "Pre-book via Japan Taxi app; limited availability", estimatedCost: "¥25,000+ ($170+)" },
  ],
  SIN: [
    { type: "Train", name: "MRT (CG Line)", description: "Direct train from Changi to city centre (30 min)", estimatedCost: "SGD 2.50 ($1.80)" },
    { type: "Taxi", name: "Metered Taxi", description: "Available 24/7 at all terminals; surcharges apply at night", estimatedCost: "SGD 20–40 ($15–30)" },
    { type: "Bus", name: "Public Bus 36", description: "Bus service connecting to Changi Business Park and MRT", estimatedCost: "SGD 2 ($1.50)" },
  ],
  BKK: [
    { type: "Train", name: "Airport Rail Link", description: "Express to Makkasan station (15 min), then connect to BTS/MRT", estimatedCost: "฿45 ($1.30)" },
    { type: "Taxi", name: "Metered Taxi", description: "Official taxis from Level 1 arrivals; insist on meter", estimatedCost: "฿200–400 ($6–12)" },
    { type: "Rideshare", name: "Grab", description: "Southeast Asia's leading rideshare; dedicated pickup area", estimatedCost: "฿250–500 ($7–14)" },
  ],
  FRA: [
    { type: "Train", name: "S-Bahn (S8/S9)", description: "Direct to Frankfurt Hauptbahnhof (15 min)", estimatedCost: "€5.35 ($5.80)" },
    { type: "Taxi", name: "Taxi", description: "Metered taxis available outside arrivals", estimatedCost: "€30–45 ($33–49)" },
    { type: "Bus", name: "FlixBus", description: "Long-distance coaches to major German cities", estimatedCost: "€10–30 ($11–33)" },
  ],
  BOM: [
    { type: "Train", name: "Mumbai Metro", description: "Limited metro access near the airport; auto-rickshaw to station", estimatedCost: "₹40–80 ($0.50–1)" },
    { type: "Taxi", name: "Prepaid Taxi", description: "MERU / prepaid taxi counter in arrivals hall", estimatedCost: "₹500–1200 ($6–15)" },
    { type: "Rideshare", name: "Uber / Ola", description: "Available at Terminal 2 pickup zone", estimatedCost: "₹300–800 ($4–10)" },
  ],
  HND: [
    { type: "Train", name: "Keikyu Line", description: "Direct to Shinagawa (15 min), connect to JR Yamanote", estimatedCost: "¥410 ($2.80)" },
    { type: "Monorail", name: "Tokyo Monorail", description: "Connects to Hamamatsuchō station (18 min)", estimatedCost: "¥500 ($3.40)" },
    { type: "Bus", name: "Airport Limousine", description: "Comfortable buses to Shinjuku, Shibuya, and hotels", estimatedCost: "¥1,000–1,300 ($7–9)" },
  ],
};

// ─────────────────────────────────────────────────────────
// Simulated weather (deterministic based on city)
// ─────────────────────────────────────────────────────────

function getSimulatedWeather(iata: string): WeatherCondition {
  const weatherMap: Record<string, WeatherCondition> = {
    DEL: { summary: "Hazy sunshine", temperature: 28, humidity: 55, windSpeed: 12, icon: "🌤️" },
    BOM: { summary: "Partly cloudy", temperature: 31, humidity: 72, windSpeed: 18, icon: "⛅" },
    LHR: { summary: "Overcast", temperature: 9, humidity: 78, windSpeed: 22, icon: "☁️" },
    JFK: { summary: "Clear skies", temperature: 5, humidity: 40, windSpeed: 15, icon: "☀️" },
    DXB: { summary: "Sunny & hot", temperature: 36, humidity: 35, windSpeed: 8, icon: "☀️" },
    NRT: { summary: "Light rain", temperature: 14, humidity: 80, windSpeed: 10, icon: "🌧️" },
    HND: { summary: "Partly cloudy", temperature: 15, humidity: 65, windSpeed: 14, icon: "⛅" },
    FRA: { summary: "Cloudy", temperature: 7, humidity: 70, windSpeed: 20, icon: "☁️" },
    SIN: { summary: "Thunderstorms", temperature: 30, humidity: 88, windSpeed: 6, icon: "⛈️" },
    BKK: { summary: "Hot & humid", temperature: 33, humidity: 82, windSpeed: 5, icon: "🌤️" },
  };

  return weatherMap[iata] ?? {
    summary: "Data unavailable",
    temperature: 0,
    humidity: 0,
    windSpeed: 0,
    icon: "❓",
  };
}

// ─────────────────────────────────────────────────────────
// Disruption index (simulated)
// ─────────────────────────────────────────────────────────

function getDisruptionIndex(iata: string): number {
  const map: Record<string, number> = {
    DEL: 31, BOM: 42, LHR: 44, JFK: 38, DXB: 15,
    NRT: 22, HND: 18, FRA: 35, SIN: 12, BKK: 28,
  };
  return map[iata] ?? 50;
}

// ─────────────────────────────────────────────────────────
// Advisory logic
// ─────────────────────────────────────────────────────────

function getAdvisoryLevel(
  safetyScore: number,
  disruptionIndex: number,
): "none" | "low" | "moderate" | "high" {
  const combined = (100 - safetyScore) * 0.6 + disruptionIndex * 0.4;
  if (combined >= 55) return "high";
  if (combined >= 35) return "moderate";
  if (combined >= 15) return "low";
  return "none";
}

function getAdvisoryNotes(iata: string): string[] {
  const notesMap: Record<string, string[]> = {
    DEL: [
      "E-visa available for most nationalities.",
      "Yellow fever certificate required if arriving from endemic zones.",
      "Air quality may be poor during winter months — pack a mask.",
    ],
    LHR: [
      "ETA required for visa-waiver nationals from 2 Jan 2026.",
      "Border Force delays possible at Terminal 5.",
      "No current travel advisories.",
    ],
    JFK: [
      "ESTA required for Visa Waiver Program nationals.",
      "Global Entry expedites customs clearance.",
      "TSA PreCheck can reduce security wait times significantly.",
    ],
    DXB: [
      "UAE visa on arrival for 70+ nationalities.",
      "Alcohol is allowed in licensed venues and duty-free.",
      "Dress modestly in public areas outside hotels and resorts.",
    ],
    NRT: [
      "Visit Japan Web registration recommended pre-arrival.",
      "Japan Rail Pass can be activated at the airport.",
      "Declare any medication containing codeine.",
    ],
    SIN: [
      "No visa required for stays under 90 days for most nationalities.",
      "SG Arrival Card must be completed electronically before arrival.",
      "Drug penalties are extremely severe — zero tolerance.",
    ],
    BKK: [
      "Visa on arrival for 30 days for most nationalities.",
      "Thailand Pass registration may still be required — check before travel.",
      "Travel insurance is recommended but not mandatory.",
    ],
    FRA: [
      "Schengen visa required for non-EU nationals (90 days in 180).",
      "ETIAS will be required from 2026 for visa-exempt travellers.",
      "Frankfurt has fast-track security for business class passengers.",
    ],
  };
  return notesMap[iata] ?? ["No specific advisories available for this destination."];
}

// ─────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────

/**
 * Returns a full DestinationInsight object for the given IATA code.
 * Falls back to sensible defaults for unknown airports.
 */
export function getDestinationInsight(iata: string): DestinationInsight {
  const code = iata.toUpperCase();
  const airport = airportDatabase[code];
  const countryCode = airport?.countryCode ?? "UNKNOWN";
  const profile = countryProfiles[countryCode];

  const safetyScore = profile?.safetyScore ?? 50;
  const disruptionIndex = getDisruptionIndex(code);
  const advisoryLevel = getAdvisoryLevel(safetyScore, disruptionIndex);

  return {
    iata: code,
    city: airport?.city ?? code,
    country: profile?.country ?? "Unknown",
    flag: profile?.flag ?? "🏳️",
    timezone: airport?.timezone ?? "UTC",
    weather: getSimulatedWeather(code),
    safetyScore,
    disruptionIndex,
    advisoryLevel,
    advisoryNotes: getAdvisoryNotes(code),
    emergencyContacts: profile?.emergencyContacts ?? [
      { service: "Emergency", number: "112", notes: "International emergency number" },
    ],
    transportation: transportByCity[code] ?? [
      { type: "Taxi", name: "Airport Taxi", description: "Metered taxis available outside arrivals", estimatedCost: "Varies" },
    ],
    culturalTips: profile?.culturalTips ?? [
      "Research local customs before your visit.",
      "Learn a few basic phrases in the local language.",
    ],
    topAlternatives: airport?.topAlternatives ?? [],
  };
}

/**
 * Returns insights for multiple destinations at once.
 */
export function getMultipleDestinationInsights(
  iataCodes: string[],
): DestinationInsight[] {
  return iataCodes.map(getDestinationInsight);
}

/**
 * Returns all known IATA codes in the database.
 */
export function getAvailableDestinations(): string[] {
  return Object.keys(airportDatabase);
}

/**
 * Searches destinations by partial city name or IATA code.
 */
export function searchDestinations(query: string): DestinationInsight[] {
  const q = query.toLowerCase();
  const matches = Object.values(airportDatabase).filter(
    (a) =>
      a.iata.toLowerCase().includes(q) ||
      a.city.toLowerCase().includes(q),
  );
  return matches.map((a) => getDestinationInsight(a.iata));
}

// ─── Destination Confidence Module ──────────────────────────────────────────

import type { DestinationConfidence } from "@/types";

/** Transport reliability scores by country (0–100, higher = more reliable). */
const transportReliability: Record<string, number> = {
  IN: 52,
  GB: 78,
  US: 72,
  AE: 85,
  JP: 95,
  DE: 88,
  SG: 92,
  TH: 58,
};

/**
 * Returns a confidence-oriented destination profile with safety score,
 * advisory level, emergency contact numbers, and transport reliability.
 *
 * @param iata  Airport IATA code (e.g. "DEL")
 */
export function getDestinationConfidence(iata: string): DestinationConfidence {
  const code = iata.toUpperCase();
  const airport = airportDatabase[code];
  const countryCode = airport?.countryCode ?? "US";
  const profile = countryProfiles[countryCode];

  const safetyScore = profile?.safetyScore ?? 50;

  const advisoryLevel: DestinationConfidence["advisoryLevel"] =
    safetyScore >= 75 ? "Low" : safetyScore >= 50 ? "Medium" : "High";

  const emergencyContacts = (profile?.emergencyContacts ?? []).map(
    (c) => `${c.service}: ${c.number}`,
  );

  const reliability = transportReliability[countryCode] ?? 60;

  return {
    safetyScore,
    advisoryLevel,
    emergencyContacts,
    transportReliability: reliability,
  };
}
