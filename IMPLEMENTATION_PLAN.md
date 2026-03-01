# FlightRiskRadar - Real Data & Agentic Chat Implementation Plan

**Date:** March 1, 2026  
**Goal:** Transform demo with real API data and conversational AI interface  
**Timeline:** Complete before video demo today

---

## 🎯 Objectives

1. **Replace Mock Data** - Use real TBO, OpenSky, and OpenWeather APIs
2. **Groq AI Integration** - Intelligent risk analysis and explanations
3. **Agentic Chat Interface** - Central conversational interface for all features
4. **Systematic Execution** - Plan → Implement → Test → Commit → Repeat

---

## 📊 Current State Analysis

### ✅ Working Integrations
- **TBO Air API** - Flight search endpoint at `/api/tbo-search`
- **OpenSky Network** - Historical route statistics in `lib/opensky.ts`
- **OpenWeather API** - Weather data (key configured)
- **Groq API** - LLM access (key configured)
- **Supabase** - Database (REST API configured, needs table creation)

### ⚠️ Mock Data Locations
- `app/(dashboard)/dashboard/page.tsx` - Hardcoded flights, stats, risk scores
- `app/(dashboard)/flight-intelligence/page.tsx` - Mock flight search results
- `app/(dashboard)/destination-intelligence/page.tsx` - Mock destination data
- `app/(dashboard)/saved-trips/page.tsx` - Mock saved trips
- Intelligence engines - Use synthetic data

### 🔧 Components Needed
1. **Chat Interface** - New modal/sidebar component
2. **Chat API** - Orchestration endpoint for AI + tools
3. **Tool Functions** - Flight search, risk analysis, weather, hotels
4. **Real Data Hooks** - React hooks for live API calls
5. **Groq Integration** - Function calling for agentic behavior

---

## 🗺️ Implementation Phases

### **Phase 1: Groq AI Integration (30 min)**
**Goal:** Get Groq working for intelligent responses

**Files to create:**
- `lib/groq.ts` - Groq client wrapper
- `lib/ai-tools.ts` - Function definitions for AI
- `app/api/ai-chat/route.ts` - Chat endpoint with function calling

**Tasks:**
1. Create Groq client with function calling
2. Define tools: `searchFlights`, `analyzeRisk`, `getWeather`, `searchHotels`
3. Implement tool execution logic
4. Test with sample queries

**Commit:** `feat: Add Groq AI integration with function calling`

---

### **Phase 2: Chat Interface Component (45 min)**
**Goal:** Build beautiful chat UI

**Files to create:**
- `components/chat/ChatInterface.tsx` - Main chat component
- `components/chat/ChatMessage.tsx` - Individual message
- `components/chat/ChatInput.tsx` - Input with suggestions
- `components/chat/ChatToolResult.tsx` - Display tool outputs
- `app/(dashboard)/chat/page.tsx` - Dedicated chat page

**Features:**
- Floating chat button on all pages
- Full-screen chat modal
- Streaming responses
- Tool execution visualization
- Suggested prompts (e.g., "Search flights from DXB to NYC")
- Flight cards, hotel cards, risk badges

**Commit:** `feat: Add conversational AI chat interface`

---

### **Phase 3: Dashboard with Real Data (30 min)**
**Goal:** Replace all mock data with API calls

**Files to modify:**
- `app/(dashboard)/dashboard/page.tsx` - Fetch user's real flights
- Intelligence engines - Use real APIs

**Implementation:**
1. Remove hardcoded `upcomingFlights` array
2. Fetch from `/api/user-flights` (returns user's saved searches)
3. Calculate real stats from API data
4. Use OpenSky for live congestion
5. Use OpenWeather for actual weather risk

**Commit:** `refactor: Replace mock dashboard data with real APIs`

---

### **Phase 4: Flight Intelligence Page (30 min)**
**Goal:** Interactive flight search with real results

**Files to modify:**
- `app/(dashboard)/flight-intelligence/page.tsx`

**Features:**
- Search form: Origin, Destination, Date, Passengers
- Call `/api/tbo-search` on submit
- Display real flight results with:
  - Airline logo
  - Flight number
  - Times and duration
  - Price
  - Risk score (from our engine)
  - OpenSky reliability data
  - Weather alerts
- "Book with AI Assistance" button → Opens chat

**Commit:** `feat: Implement real flight search in Flight Intelligence`

---

### **Phase 5: Agentic Chat Features (45 min)**
**Goal:** Full conversational trip planning

**AI Capabilities:**
1. **Flight Search**
   - "Find flights from Dubai to Delhi on March 15"
   - Calls TBO API
   - Analyzes risk for each flight
   - Recommends best option

2. **Risk Analysis**
   - "What are the risks for EK203?"
   - Analyzes: weather, delays, congestion, geopolitical
   - Explains in natural language

3. **Hotel Search**
   - "Find hotels near JFK airport under $200"
   - Calls TBO Hotel API
   - Shows availability and prices

4. **Weather Impact**
   - "Will weather affect my flight to London?"
   - Fetches OpenWeather data
   - Interprets impact

5. **Multi-Step Planning**
   - "Plan a trip from NYC to Paris next week"
   - Searches flights
   - Recommends hotels
   - Analyzes risks
   - Suggests best itinerary

**Commit:** `feat: Add multi-step agentic trip planning`

---

### **Phase 6: Polish & Error Handling (20 min)**
**Goal:** Production-ready UX

**Tasks:**
1. Loading states for all API calls
2. Error messages for failed requests
3. Rate limiting indicators
4. Fallback to demo data if APIs fail
5. Toast notifications for tool execution
6. Chat history persistence (localStorage)

**Commit:** `polish: Add loading states and error handling`

---

### **Phase 7: Testing & Demo Prep (30 min)**
**Goal:** Verify everything works for video

**Test Scenarios:**
1. Chat: "Search flights from DXB to DEL on March 15"
2. Chat: "What's the weather in Delhi?"
3. Chat: "Analyze the risk for Emirates flight EK203"
4. Chat: "Find me a hotel in Delhi under $100"
5. Chat: "Plan a complete trip from Dubai to London"
6. Dashboard: Shows real flight data
7. Flight Intelligence: Search returns real results

**Commit:** `test: Verify all integrations for demo`

---

## 🏗️ Technical Architecture

### **AI Chat Flow**
```
User Message
    ↓
Chat API (/api/ai-chat)
    ↓
Groq LLM (function calling)
    ↓
Tool Execution (parallel)
    ├─ searchFlights → TBO API
    ├─ analyzeRisk → Risk Engine + OpenSky
    ├─ getWeather → OpenWeather API
    └─ searchHotels → TBO Hotel API
    ↓
AI Response with Results
    ↓
Chat UI (formatted display)
```

### **Data Flow**
```
Frontend Component
    ↓ (React Query / fetch)
API Route Handler
    ↓
Service Layer (lib/)
    ├─ TBO Air Service
    ├─ OpenSky Service  
    ├─ OpenWeather Service
    ├─ Groq AI Service
    └─ Risk Engine
    ↓
External APIs
```

---

## 📦 Key Files to Create/Modify

### **New Files (Create)**
1. `lib/groq.ts` - Groq client
2. `lib/ai-tools.ts` - Tool definitions
3. `app/api/ai-chat/route.ts` - AI orchestration
4. `components/chat/ChatInterface.tsx` - Main UI
5. `components/chat/ChatMessage.tsx` - Message component
6. `components/chat/ChatInput.tsx` - Input component
7. `components/chat/ChatToolResult.tsx` - Tool result display
8. `hooks/useChat.ts` - Chat state management
9. `lib/openweather.ts` - OpenWeather service

### **Modified Files (Update)**
1. `app/(dashboard)/dashboard/page.tsx` - Real data
2. `app/(dashboard)/flight-intelligence/page.tsx` - Real search
3. `components/layout/DashboardLayoutClient.tsx` - Add chat button
4. `lib/riskEngine.ts` - Use real APIs
5. `.env.local` - Verify all API keys

---

## 🎨 Chat UX Design

### **Chat Button (Persistent)**
- Fixed position: bottom-right corner
- Floating action button with pulse animation
- Badge for unread AI suggestions
- Opens modal overlay

### **Chat Interface**
```
┌─────────────────────────────────────┐
│  TravelGuardian AI  🤖          [×] │
├─────────────────────────────────────┤
│                                     │
│  🤖 Hi! I can help you plan trips, │
│     search flights, analyze risks,  │
│     and book hotels. What would you │
│     like to do?                     │
│                                     │
│  💬 You: Find flights from DXB to  │
│          DEL on March 15            │
│                                     │
│  🤖 Searching flights...            │
│     [Tool: TBO Flight Search]       │
│     ✓ Found 8 flights               │
│                                     │
│     ┌─────────────────────────┐    │
│     │ EK203 - Emirates        │    │
│     │ 08:20 → 14:30 (4h 10m)  │    │
│     │ Risk: Low (18/100)      │    │
│     │ Price: AED 1,450        │    │
│     │ [Book] [Details]        │    │
│     └─────────────────────────┘    │
│                                     │
│     I recommend EK203 - it has the │
│     lowest risk score and best on- │
│     time performance.               │
│                                     │
├─────────────────────────────────────┤
│  [Type your message...]        [→] │
│                                     │
│  💡 Try: "What's the weather?"     │
└─────────────────────────────────────┘
```

---

## ✅ Success Criteria

### **Functional Requirements**
- [ ] Chat responds to natural language queries
- [ ] Flight search returns real TBO results
- [ ] Risk analysis uses real data (OpenSky, weather)
- [ ] Hotel search works with TBO Hotel API
- [ ] Multi-step conversations work correctly
- [ ] Dashboard shows real/recent searches
- [ ] All mock data removed

### **UX Requirements**
- [ ] Chat loads in < 1 second
- [ ] Streaming responses feel responsive
- [ ] Tool execution is visible to user
- [ ] Error messages are helpful
- [ ] Mobile responsive
- [ ] Keyboard shortcuts work (Cmd+K to open)

### **Demo Requirements**
- [ ] Can demonstrate full trip planning in chat
- [ ] Flight search shows diverse results
- [ ] Risk scores are accurate and explainable
- [ ] Chat can handle follow-up questions
- [ ] Visual polish (animations, loading states)

---

## 🚀 Execution Strategy

1. **Work in small commits** - Each phase = 1-2 commits
2. **Test continuously** - Verify each feature before moving on
3. **Keep server running** - Hot reload for fast iteration
4. **Use parallel development** - Some files can be created together
5. **Fallback gracefully** - Demo mode if Supabase table isn't created

---

## 📝 Git Commit Strategy

```bash
# Phase 1
git add lib/groq.ts lib/ai-tools.ts app/api/ai-chat/route.ts
git commit -m "feat: Add Groq AI integration with function calling"

# Phase 2
git add components/chat/ app/(dashboard)/chat/
git commit -m "feat: Add conversational AI chat interface"

# Phase 3
git add app/(dashboard)/dashboard/page.tsx
git commit -m "refactor: Replace mock dashboard data with real APIs"

# Phase 4
git add app/(dashboard)/flight-intelligence/page.tsx
git commit -m "feat: Implement real flight search"

# Phase 5
git add lib/ai-tools.ts app/api/ai-chat/route.ts
git commit -m "feat: Add multi-step agentic trip planning"

# Phase 6
git add components/ lib/
git commit -m "polish: Add loading states and error handling"

# Phase 7
git commit -m "test: Verify all integrations for demo"
```

---

## 🎬 Demo Script (5 minutes)

### **Act 1: Introduction (30 sec)**
- "This is TravelGuardian AI - your intelligent travel companion"
- Show landing page
- Click "Get started" → Dashboard

### **Act 2: Conversational Planning (2 min)**
- Open chat: "Plan a trip from Dubai to Delhi on March 15"
- AI searches flights, analyzes risks, recommends options
- Follow-up: "What's the weather like in Delhi?"
- Follow-up: "Find me a hotel near the airport under $100"
- AI provides complete itinerary

### **Act 3: Risk Analysis (1 min)**
- Click on a high-risk flight
- AI explains: "This flight has elevated risk due to..."
- Show historical data from OpenSky
- Show weather alerts

### **Act 4: Dashboard Overview (1 min)**
- Show live dashboard with real data
- Explain intelligence engines
- Show drift indicators, confidence scores

### **Act 5: Wrap-up (30 sec)**
- "All powered by real APIs: TBO Air, OpenSky, OpenWeather, and Groq AI"
- "Built for TBO Hackathon 2026"
- Show GitHub repo

---

## 🔥 Let's Execute!

Starting with Phase 1: Groq AI Integration...
