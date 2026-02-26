# Frontend Module

## Purpose
Next.js web application for FlightRiskRadar - provides flight search UI, risk visualization, and hotel recovery options.

## Tech Stack
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Charts**: Recharts
- **State**: React Context/Hooks

## Environment Variables

Create `.env.local` file:

```env
# Backend API
NEXT_PUBLIC_API_URL=http://localhost:8000

# Optional: Analytics
NEXT_PUBLIC_GA_ID=
```

## Getting Started

### Install Dependencies
```bash
npm install
```

### Run Development Server
```bash
npm run dev
# Opens http://localhost:3000
```

### Build for Production
```bash
npm run build
npm run start
```

## Project Structure

```
src/
├── app/
│   ├── page.tsx              # Home page with flight search
│   ├── results/
│   │   └── page.tsx          # Search results with risk scores
│   └── api/                  # API routes (if using Next.js API)
├── components/
│   ├── FlightSearch.tsx      # Search form component
│   ├── RiskScore.tsx         # Risk visualization
│   ├── HotelRecovery.tsx     # Hotel recovery options
│   └── WeatherAlert.tsx      # Weather warnings
├── lib/
│   └── api.ts                # API client functions
└── types/
    └── index.ts              # TypeScript types
```

## API Integration

### Search Flights
```typescript
const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/search`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    origin: 'DXB',
    destination: 'DEL',
    date: '2026-03-15',
    passengers: 1
  })
});
const data = await response.json();
```

## Key Features to Implement

1. **Flight Search Form**
   - Origin/destination autocomplete
   - Date picker
   - Passenger count
   - Submit to backend API

2. **Risk Score Display**
   - Overall risk percentage (0-100)
   - Risk factors breakdown (weather, historical delays, etc.)
   - Color-coded indicators (green/yellow/red)

3. **Hotel Recovery Panel**
   - Show when risk > 70%
   - Display TBO hotel options
   - Direct booking links

4. **Flight Alternatives**
   - Alternative flights same route
   - Different airlines
   - Different times/dates

## Local Development Notes

- Frontend runs independently on port 3000
- Mock data during backend development
- Use browser DevTools for debugging
- Hot reload enabled for fast iteration

## Deployment

**Vercel (Recommended for 2-day deadline)**
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Set environment variables in Vercel dashboard
```

**GCP Cloud Run (Alternative)**
```bash
# Build container
gcloud builds submit --tag gcr.io/PROJECT_ID/flightrisk-frontend

# Deploy
gcloud run deploy flightrisk-frontend \
  --image gcr.io/PROJECT_ID/flightrisk-frontend \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated
```

## Testing Checklist

- [ ] Flight search form submits correctly
- [ ] Results display with risk scores
- [ ] Hotel recovery shows when risk is high
- [ ] Responsive design (mobile/desktop)
- [ ] Loading states work
- [ ] Error handling displays messages

## Common Issues

**API not connecting**: Check NEXT_PUBLIC_API_URL environment variable
**Build fails**: Run `npm install` to update dependencies
**Styles not loading**: Restart dev server after Tailwind config changes

## Agent Instructions

This module can be developed independently using mock data. Create mock responses in `src/lib/mockData.ts` that match the backend API schema. Replace with real API calls once backend is ready.

Priority: HIGH - User-facing component, start immediately
Estimated Time: 8-12 hours
Dependencies: None (can use mock data)
