# FlightRiskRadar - Demo Guide & Test Script

**Date:** March 1, 2026  
**Goal:** Record compelling 4-5 minute demo video for TBO Hackathon  
**Status:** Ready for Demo ✅

---

## 🎬 Quick Start

1. **Ensure server is running:**
   ```bash
   npm run dev
   # Navigate to: http://localhost:3000
   ```

2. **Open dashboard:** Click "Get started free" or go directly to `/dashboard`

3. **Open AI chat:** Click the floating chat button (bottom-right corner)

---

## 🎯 Demo Script (5 minutes)

### **Act 1: Introduction (30 seconds)**

**Script:**
> "Welcome to TravelGuardian AI - an intelligent travel platform that helps you make safer, smarter travel decisions. Built for the TBO Hackathon 2026."

**Actions:**
- Show landing page
- Highlight key features
- Click "Get started free"

**Key Points:**
- Real-time flight search via TBO Air API
- Risk analysis using OpenSky Network data
- Weather intelligence via OpenWeather
- AI-powered recommendations via Groq

---

### **Act 2:  Conversational Trip Planning (2 minutes)**

**Script:**
> "The centerpiece is our AI assistant. Instead of filling forms, just have a conversation."

**Demo Flow:**

1. **Open chat** (click floating button)

2. **First query:** Type or click suggestion
   ```
   Search flights from DXB to DEL on March 15
   ```

3. **Watch AI work:**
   - AI calls `searchFlights` tool
   - Fetches real TBO flights
   - Calculates risk scores
   - Presents sorted results

4. **Follow-up query:**
   ```
   What's the risk for Emirates EK203?
   ```

5. **Watch risk analysis:**
   - AI calls `analyzeRisk` tool
   - Uses OpenSky historical data
   - Explains delays, reliability, weather impact

6. **Weather check:**
   ```
   What's the weather in Delhi?
   ```

7. **Hotel search:**
   ```
   Find me a hotel in Delhi under $100
   ```

**Key Features to Highlight:**
- ✅ Natural language understanding
- ✅ Function calling (tool execution visible)
- ✅ Real-time API integration
- ✅ Multi-step conversations
- ✅ Context awareness

---

### **Act 3: Dashboard Intelligence (1 minute)**

**Script:**
> "Our dashboard provides comprehensive travel intelligence at a glance."

**Tour the Dashboard:**

1. **Stats Overview**
   - Flights monitored
   - Average risk score
   - Active alerts
   - Trips this year

2. **Upcoming Flights**
   - Shows saved/searched flights
   - Color-coded risk levels
   - Quick risk breakdown

3. **Intelligence Engines** (briefly mention)
   - Risk Engine: Historical + Real-time data
   - Drift Engine: Track risk changes over time
   - Confidence Engine: Trip reliability scoring
   - Recovery Engine: Alternative options
   - Arrival Engine: Destination readiness

---

### **Act 4: Flight Intelligence Page (1 minute)**

**Script:**
> "For power users, we have dedicated search and analysis tools."

**Navigate to Flight Intelligence:**
- Click "Flight Intelligence" in sidebar
- Show search form
- Enter: DXB → LHR on March 20
- Show results with:
  - Real flight options
  - Risk scores
  - Price comparison
  - Airline reliability

---

### **Act 5: Technical Overview (30 seconds)**

**Script:**
> "Under the hood, we integrate multiple APIs to provide intelligence you can trust."

**Show API Integrations:**
- **TBO Air API**: Real-time flight availability and pricing
- **OpenSky Network**: Historical delay and reliability data
- **OpenWeather API**: Weather conditions and forecasts
- **Groq AI**: LLaMA 3.3 with function calling for conversational interface
- **Supabase**: User data and trip storage

**Architecture Highlight:**
- Next.js 16 with React 19
- TypeScript for type safety
- Real-time risk calculation
- Edge-ready deployment

**GitHub:** github.com/tester248/FlightRiskRadar

---

## ✅ Pre-Demo Checklist

### **Environment**
- [ ] `GROQ_API_KEY` configured in `.env.local`
- [ ] `TBO_AIR_*` credentials configured
- [ ] `OPENWEATHER_API_KEY` configured
- [ ] Server running: `npm run dev`
- [ ] No console errors in terminal

### **Test Scenarios**
- [ ] Landing page loads
- [ ] Dashboard accessible (demo mode)
- [ ] Chat button visible (bottom-right)
- [ ] Chat opens smoothly
- [ ] Suggestion prompts work
- [ ] Flight search returns results
- [ ] Risk analysis shows data
- [ ] Weather check works

### **Browser**
- [ ] Clear cache/cookies
- [ ] Open incognito/private window
- [ ] Zoom level at 100%
- [ ] Full screen for recording
- [ ] Developer tools closed

---

## 🧪 Test Commands

### **Test AI Chat Endpoint**
```bash
curl -X POST http://localhost:3000/api/ai-chat \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {
        "role": "user",
        "content": "Search flights from DXB to DEL on March 15"
      }
    ]
  }' | jq .
```

**Expected:** JSON response with `success: true`, `message` field, and `tool_calls` array

### **Test TBO Search Endpoint**
```bash
curl -X POST http://localhost:3000/api/tbo-search \
  -H "Content-Type: application/json" \
  -d '{
    "origin": "DXB",
    "destination": "DEL",
    "date": "2026-03-15",
    "adults": 1
  }' | jq .
```

**Expected:** Array of flight objects with risk scores

### **Test OpenWeather**
```bash
curl "http://api.openweathermap.org/data/2.5/weather?q=Dubai&appid=$OPENWEATHER_API_KEY" | jq .
```

**Expected:** Weather data for Dubai

---

## 🎥 Recording Tips

### **Setup**
1. **Screen Resolution:** 1920x1080 (Full HD)
2. **Recording Tool:** OBS Studio, Loom, or macOS Screen Recording
3. **Audio:** Clear microphone, minimal background noise
4. **Browser:** Chrome (best dev tools visibility)

### **Visual**
- Clean desktop (close unnecessary apps)
- Browser toolbar hidden (F11 fullscreen)
- Hide bookmarks bar
- Dark mode (matches app theme)

### **Narration**
- Speak clearly and at moderate pace
- Explain **what** you're doing and **why**
- Highlight unique features (AI chat, risk scores)
- Show enthusiasm but stay professional

### **Pacing**
- Don't rush - let AI responses load
- Pause briefly between sections
- Show results fully before moving on

---

##  🐛 Troubleshooting

### **Chat doesn't open**
- Check browser console for errors
- Verify `hooks/useChat.ts` compiled
- Restart Next.js server

### **AI returns errors**
- Check `GROQ_API_KEY` in `.env.local`
- Verify Groq API has credits/quota
- Check network console for API failures

### **No flight results**
- Verify TBO credentials in `.env.local`
- Check TBO API status
- Try different routes (DXB→DEL, JFK→LHR)

### **Risk scores show 0**
- OpenSky might not have data for all routes
- Check `lib/riskEngine.ts` logs
- Fallback is expected for some routes

---

## 📊 Demo Data Suggestions

### **Routes with Good Data**
1. **DXB → DEL** (Dubai to Delhi)
   - High traffic route
   - Good OpenSky data
   - Multiple airlines

2. **JFK → LHR** (New York to London)
   - Transatlantic route
   - Excellent historical data
   - Premium airlines

3. **LAX → SFO** (Los Angeles to San Francisco)
   - Domestic US route
   - Frequent flights
   - Good for risk comparison

### **Airlines to Mention**
- **Emirates (EK)**: Middle East premium
- **British Airways (BA)**: European flag carrier
- **United (UA)**: US domestic/international

### **Risk Scenarios**
- **Low Risk (0-30)**: Short domestic flights, good weather
- **Moderate Risk (31-60)**: International routes, some delays
- **High Risk (61-100)**: Bad weather, congestion, long-haul

---

## 🚀 What Makes This Special

**For the judges, emphasize:**

1. **Real Integration**
   - Not mock data - actual API calls
   - Real-time pricing and availability
   - Historical reliability from OpenSky

2. **AI Innovation**
   - Natural language interface
   - Function calling (AI chooses which APIs to use)
   - Context-aware conversations

3. **Risk Intelligence**
   - Unique risk scoring algorithm
   - Multiple data sources (OpenSky, weather, historical)
   - Actionable recommendations

4. **User Experience**
   - No forms - just chat
   - Beautiful, modern UI
   - Instant results

5. **Technical Excellence**
   - TypeScript + Next.js 16 + React 19
   - Edge-ready architecture
   - Scalable API design

---

## 📝 Post-Demo Notes

### **What Worked Well**
- [ ] Chat responsiveness
- [ ] API integrations
- [ ] Visual design
- [ ] Narration clarity

### **What to Improve**
- [ ] Faster load times
- [ ] More data sources
- [ ] Mobile responsiveness
- [ ] Additional features

### **Feedback Received**
- [ ] Judge comments:
- [ ] Team suggestions:
- [ ] User testing:

---

## 🏆 Submission Checklist

- [ ] Video recorded (4-5 minutes)
- [ ] Video edited (title, transitions)
- [ ] Video uploaded (YouTube/Vimeo unlisted)
- [ ] Code pushed to GitHub
- [ ] README updated with setup instructions
- [ ] Live demo deployed (Vercel/Netlify)
- [ ] Submission form completed
- [ ] Team registered

---

## 📧 Contact & Resources

**GitHub:** https://github.com/tester248/FlightRiskRadar  
**Demo:** http://localhost:3000

**APIs Used:**
- TBO Air: https://www.tbotechnology.in/
- OpenSky Network: https://opensky-network.org/
- OpenWeather: https://openweathermap.org/
- Groq: https://groq.com/

---

## 🎉 Good Luck!

You've built something innovative and functional. Now go record an amazing demo and win that hackathon! 🚀

**Remember:** The judges want to see:
1. Real working code (not slides)
2. Actual API integration (not mocks)
3. Innovative use of technology
4. Clear business value
5. Scalable architecture

You have all of that. Now show it off with confidence! 💪
