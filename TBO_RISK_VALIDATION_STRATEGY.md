# TBO API Risk Validation Strategy
## FlightRiskRadar - How TBO Results Enhance Risk Assessment

**Date:** February 26, 2026  
**Purpose:** Define how TBO API responses validate and enhance flight risk scores

---

## 🎯 Core Concept: Two-Layer Risk Assessment

### Current Risk Score (0-100)
**Calculated by existing agents:**
```
Risk Score = Weighted Average of:
  • Historical Performance (20%)
  • Weather Conditions (30%)
  • Airline Reliability (20%)
  • Seasonal Factors (15%)
  • Airport/Route Complexity (15%)
```

**Problem:** This tells us the PROBABILITY of disruption, but not the IMPACT or RECOVERABILITY.

### TBO Validation Layer (NEW)
**Enhances risk with recovery availability:**
```
Final Risk Tier = Risk Score + Recovery Options Analysis
  • Can we book a backup hotel if stranded?
  • Are prices reasonable or distress-inflated?
  • Is there inventory available?
```

**Result:** Transform raw risk scores into actionable risk tiers with solutions.

---

## 🔄 Three Validation Approaches

### Approach 1: Recovery Availability Validation ✅ RECOMMENDED

**Logic:** Use TBO API to determine if recovery options exist

```python
def validate_risk_with_tbo(risk_score, airport_code, date):
    """
    Validates risk score by checking if recovery options exist
    """
    if risk_score < 70:
        # Low/Medium risk - no recovery needed
        return {
            "risk_tier": "MANAGEABLE",
            "requires_recovery": False
        }
    
    # High risk (70-100) - check TBO for recovery options
    tbo_result = search_tbo_hotels(airport_code, date)
    
    if tbo_result["hotels_found"] == 0:
        # High risk + NO recovery options = CRITICAL
        return {
            "risk_tier": "CRITICAL",
            "risk_score": risk_score + 10,  # Escalate score
            "requires_recovery": True,
            "recovery_available": False,
            "message": "⚠️ High disruption risk with limited recovery options"
        }
    
    elif tbo_result["hotels_found"] > 0 and tbo_result["avg_price"] > 300:
        # High risk + expensive hotels = ELEVATED
        return {
            "risk_tier": "ELEVATED",
            "risk_score": risk_score + 5,
            "requires_recovery": True,
            "recovery_available": True,
            "recovery_cost": "HIGH",
            "message": "⚠️ High risk but recovery options available (premium pricing)"
        }
    
    else:
        # High risk + affordable hotels available = MANAGEABLE HIGH
        return {
            "risk_tier": "MANAGEABLE_HIGH",
            "risk_score": risk_score,
            "requires_recovery": True,
            "recovery_available": True,
            "recovery_cost": "MODERATE",
            "message": "⚠️ High risk with good recovery options available"
        }
```

**Benefits:**
- ✅ Gives users actionable context ("risk exists BUT here's your safety net")
- ✅ Differentiates between "high risk with options" vs "high risk stranded"
- ✅ Aligns with TBO PS: "meaningful support before, during, and at the destination"

**Implementation:**

```python
# In TBO Recovery Agent
class TBORecoveryAgent(Agent):
    
    def validate_and_enhance_risk(self, flight_data, base_risk_score, weather_analysis):
        """
        Takes base risk score and validates with TBO availability
        Returns enhanced risk assessment with recovery tier
        """
        
        # Extract critical airport (layover or destination)
        critical_airport = self._identify_critical_airport(flight_data, weather_analysis)
        
        # Calculate date range (day of travel + 1 day buffer)
        travel_date = flight_data.get('departure_date')
        check_in = travel_date
        check_out = (datetime.strptime(travel_date, '%Y-%m-%d') + timedelta(days=1)).strftime('%Y-%m-%d')
        
        # Only check TBO for high-risk scenarios
        if base_risk_score < 70:
            return {
                "validated_risk_score": base_risk_score,
                "risk_tier": "LOW_TO_MEDIUM",
                "recovery_needed": False,
                "tbo_checked": False
            }
        
        # Check TBO for recovery options
        try:
            tbo_search_result = self._search_tbo_hotels(
                airport_code=critical_airport,
                check_in=check_in,
                check_out=check_out
            )
            
            # Analyze TBO results
            hotels_available = len(tbo_search_result.get('hotels', []))
            avg_price = self._calculate_avg_price(tbo_search_result.get('hotels', []))
            refundable_count = sum(1 for h in tbo_search_result.get('hotels', []) if h.get('IsRefundable'))
            
            # Validation logic
            if hotels_available == 0:
                # CRITICAL: High risk + no recovery
                risk_tier = "CRITICAL"
                validated_score = min(base_risk_score + 10, 100)
                recovery_status = "NO_OPTIONS"
                user_message = f"⚠️ CRITICAL: {base_risk_score}/100 risk with no hotel availability near {critical_airport}"
                
            elif refundable_count == 0:
                # ELEVATED: Hotels exist but none refundable
                risk_tier = "ELEVATED"
                validated_score = min(base_risk_score + 5, 100)
                recovery_status = "LIMITED_OPTIONS"
                user_message = f"⚠️ ELEVATED: {base_risk_score}/100 risk with limited flexible options"
                
            elif avg_price > 300:
                # MANAGEABLE: Recovery available but expensive
                risk_tier = "MANAGEABLE_HIGH"
                validated_score = base_risk_score
                recovery_status = "EXPENSIVE_OPTIONS"
                user_message = f"⚠️ HIGH RISK: {base_risk_score}/100 risk, but backup hotels available (${avg_price}/night avg)"
                
            else:
                # MANAGEABLE: Good recovery options
                risk_tier = "MANAGEABLE_HIGH"
                validated_score = base_risk_score
                recovery_status = "GOOD_OPTIONS"
                user_message = f"⚠️ HIGH RISK: {base_risk_score}/100 risk with good recovery options (${avg_price}/night avg)"
            
            return {
                "validated_risk_score": validated_score,
                "base_risk_score": base_risk_score,
                "risk_tier": risk_tier,
                "recovery_needed": True,
                "recovery_status": recovery_status,
                "tbo_checked": True,
                "hotels_available": hotels_available,
                "refundable_hotels": refundable_count,
                "avg_hotel_price": avg_price,
                "critical_airport": critical_airport,
                "user_message": user_message,
                "recovery_options": tbo_search_result.get('hotels', [])[:5]  # Top 5
            }
            
        except Exception as e:
            print(f"TBO validation failed: {e}")
            # Fallback: Return base risk without TBO enhancement
            return {
                "validated_risk_score": base_risk_score,
                "risk_tier": "HIGH",
                "recovery_needed": True,
                "recovery_status": "CHECK_FAILED",
                "tbo_checked": False,
                "error": str(e)
            }
```

---

### Approach 2: Price Pattern Analysis (Advanced)

**Logic:** Use hotel pricing to detect known disruptions

```python
def detect_disruption_via_pricing(airport_code, date):
    """
    Abnormally high hotel prices indicate known disruption
    """
    # Get hotels for date
    current_prices = tbo_search(airport_code, date)
    
    # Get hotels for +7 days as baseline
    baseline_prices = tbo_search(airport_code, date + 7 days)
    
    # Compare
    if current_avg > baseline_avg * 1.5:
        # Prices 50% higher = known disruption (conference, event, weather forecast)
        return {
            "pricing_anomaly": True,
            "risk_indicator": "HIGH",
            "reason": "Hotel prices 50% above normal - suggests known disruption"
        }
```

**Benefits:**
- ✅ Catches disruptions not in weather/historical data
- ✅ Real-world validation (hotels know before airlines announce)

**Challenges:**
- ❌ Requires multiple API calls (expensive)
- ❌ May be unrelated to flights (Super Bowl, concert, etc.)
- ❌ Not suitable for hackathon MVP

**Recommendation:** ⏸️ Save for future version

---

### Approach 3: Inventory Velocity Analysis (Future)

**Logic:** Monitor how fast hotels are booking up

```python
def detect_mass_rebooking(airport_code):
    """
    Sudden drop in availability = travelers booking safety nets
    """
    # Check inventory at T-0
    inventory_now = count_available_hotels(airport_code)
    
    # Check again at T-30min
    inventory_later = count_available_hotels(airport_code)
    
    # If 20% drop in 30 minutes = mass rebooking
    if (inventory_now - inventory_later) / inventory_now > 0.2:
        return {
            "mass_rebooking_detected": True,
            "risk_indicator": "VERY_HIGH",
            "reason": "20% of hotels booked in last 30min - traveler panic"
        }
```

**Benefits:**
- ✅ Real-time crowd intelligence
- ✅ Catches disruptions as they happen

**Challenges:**
- ❌ Requires stateful tracking (database)
- ❌ API rate limits
- ❌ Too complex for MVP

**Recommendation:** 🚫 Not for hackathon

---

## 📊 Risk Tier Framework

### Final Risk Presentation to Users

| Base Risk Score | TBO Status | Final Tier | Display | User Action |
|-----------------|------------|-----------|---------|-------------|
| 0-39 | N/A | **LOW** | 🟢 Green | Proceed with confidence |
| 40-69 | N/A | **MEDIUM** | 🟡 Yellow | Monitor weather updates |
| 70-84 | Hotels available ($100-200) | **MANAGEABLE HIGH** | 🟠 Orange | Book hotel safety net |
| 70-84 | Hotels available ($200-400) | **ELEVATED** | 🟠 Orange | Expensive options only |
| 70-84 | No refundable hotels | **ELEVATED** | 🔴 Red | Limited options |
| 85-100 | Hotels available | **HIGH** | 🔴 Red | Strongly recommend backup |
| 85-100 | No hotels | **CRITICAL** | 🔴⚡ Red Alert | Consider alternative route |

### UI Display Example

```
┌─────────────────────────────────────────────────────────────┐
│ RISK ASSESSMENT: MANAGEABLE HIGH                            │
├─────────────────────────────────────────────────────────────┤
│ Base Risk Score: 78/100                                     │
│ Weather Risk: HIGH (snow forecast at ORD)                   │
│ Connection Risk: MEDIUM (90min layover)                     │
│                                                              │
│ Recovery Status: ✅ AVAILABLE                                │
│ Hotels Found: 12 near Chicago O'Hare                        │
│ Avg Price: $145/night (refundable)                          │
│                                                              │
│ 💡 Recommendation:                                           │
│ Your connection has 78% disruption risk due to winter       │
│ weather, BUT we found 12 refundable hotels averaging        │
│ $145/night. Book a safety net hotel now to lock in this     │
│ price - you can cancel if your flight goes smoothly.        │
│                                                              │
│ [🛡️ Book Hotel Safety Net] [💬 Chat with AI]                │
└─────────────────────────────────────────────────────────────┘
```

vs.

```
┌─────────────────────────────────────────────────────────────┐
│ ⚠️ RISK ASSESSMENT: CRITICAL                                 │
├─────────────────────────────────────────────────────────────┤
│ Base Risk Score: 88/100                                     │
│ Validated Risk: 98/100 ⬆️ (+10 due to no recovery options)  │
│                                                              │
│ Weather Risk: VERY HIGH (blizzard forecast)                 │
│ Connection Risk: HIGH (60min layover insufficient)          │
│                                                              │
│ Recovery Status: ⚠️ LIMITED                                  │
│ Hotels Found: 0 with availability                           │
│ Alternative Flights: 3 via DFW (lower risk)                 │
│                                                              │
│ 🚨 Critical Recommendation:                                  │
│ This connection has CRITICAL disruption risk (88/100) and   │
│ we found NO hotel availability near ORD. We strongly        │
│ recommend booking an alternative route.                     │
│                                                              │
│ [✈️ View Alternative Routes] [💬 Chat with AI]               │
└─────────────────────────────────────────────────────────────┘
```

---

## 🔧 Implementation in Code

### Step 1: Modify Risk Assessment Agent

```python
# In risk_assessment_agent.py

def assess_flight_risk(self, flight_data, weather_analysis):
    """
    Assess base risk score (existing logic stays)
    """
    # ... existing risk calculation ...
    
    return {
        'overall_risk_level': risk_level,
        'risk_score': risk_score,  # This is BASE score
        'risk_components': {...},
        'recommendations': recommendations,
        # NEW: Signal that TBO validation is needed
        'requires_tbo_validation': risk_score >= 70
    }
```

### Step 2: TBO Recovery Agent Validates

```python
# In tbo_recovery_agent.py

def analyze_recovery_options(self, flight_data, risk_assessment):
    """
    Called AFTER risk assessment if risk_score >= 70
    """
    base_score = risk_assessment['risk_score']
    
    if base_score < 70:
        return None  # No validation needed
    
    # Perform TBO search
    tbo_result = self._search_hotels_for_risk_airports(flight_data)
    
    # Validate and enhance
    validated = self._validate_risk_with_tbo(base_score, tbo_result)
    
    return {
        "recovery_needed": True,
        "validated_risk_score": validated['validated_risk_score'],
        "risk_tier": validated['risk_tier'],
        "hotels": tbo_result['hotels'][:5],
        "recovery_status": validated['recovery_status'],
        "user_message": validated['user_message'],
        "explanation": self._generate_gemini_explanation(validated)
    }
```

### Step 3: Main Pipeline Integration

```python
# In main.py

def _handle_unified_route_analysis(...):
    # ... existing agent calls ...
    
    # Risk Assessment (returns base score)
    risk_result = risk_agent.assess_flight_risk(flight_data, weather_analysis)
    
    # TBO Validation (only if high risk)
    tbo_recovery = None
    if risk_result.get('risk_score', 0) >= 70:
        tbo_recovery = tbo_recovery_agent.analyze_recovery_options(
            flight_data=flight_data,
            risk_assessment=risk_result
        )
    
    # Build response
    response = {
        'risk_assessment': risk_result,  # Base scores
        'tbo_recovery': tbo_recovery,    # Validated tier + options
        ...
    }
    
    return response
```

### Step 4: Frontend Display Logic

```typescript
// In RiskAnalysisPage.tsx

interface RiskDisplay {
  baseScore: number;           // 78
  validatedScore?: number;     // 88 (if TBO validated)
  tier: string;                // "MANAGEABLE_HIGH" | "CRITICAL"
  recoveryStatus: string;      // "GOOD_OPTIONS" | "NO_OPTIONS"
}

function RiskAnalysisDisplay({ analysis }: Props) {
  const baseScore = analysis.risk_assessment.risk_score;
  const tbo = analysis.tbo_recovery;
  
  // Use validated score if available, else base
  const displayScore = tbo?.validated_risk_score || baseScore;
  const tier = tbo?.risk_tier || getRiskTierFromScore(baseScore);
  
  return (
    <div className={`risk-card ${tier.toLowerCase()}`}>
      <h2>Risk Assessment: {tier.replace('_', ' ')}</h2>
      
      <RiskScoreGauge 
        baseScore={baseScore}
        validatedScore={displayScore}
        showValidation={!!tbo}
      />
      
      {tbo && (
        <RecoveryStatusPanel
          status={tbo.recovery_status}
          hotels={tbo.hotels}
          message={tbo.user_message}
        />
      )}
    </div>
  );
}
```

---

## 📈 Validation Metrics

### How We'll Measure Success

**Accuracy Metrics:**
- % of high-risk flights where TBO finds hotels: Target >80%
- % of critical-tier predictions that result in delays: Target >60%
- User satisfaction with risk tier accuracy: Target 4+/5 stars

**Business Metrics:**
- TBO hotel bookings from recovery panel: Target 15% conversion
- User engagement with recovery options: Target 80% click-through
- Premium risk tier (critical) bookings: Target 25% conversion

**Demo Metrics:**
- Show 3 risk tiers: MANAGEABLE → ELEVATED → CRITICAL
- Demonstrate hotel availability validation
- Show price comparison ($145 vs $350 distress pricing)

---

## ✅ Implementation Checklist

**Phase 1: Core Validation (This Sprint)**
- [ ] Create `tbo_hotel_tool.py` with search functions
- [ ] Create `tbo_recovery_agent.py` with validation logic
- [ ] Implement risk tier framework (5 tiers)
- [ ] Update `main.py` to call TBO validation for risk >= 70
- [ ] Add `validated_risk_score` to response schema

**Phase 2: UI Integration**
- [ ] Update `RiskAnalysisPage.tsx` with tier display
- [ ] Create `RecoveryStatusPanel` component
- [ ] Add visual indicators (🟢🟡🟠🔴)
- [ ] Show hotel count + avg price in summary

**Phase 3: Testing**
- [ ] Unit test: TBO validation with mock responses
- [ ] Integration test: High risk (78) + hotels (12) = MANAGEABLE_HIGH
- [ ] Integration test: High risk (88) + no hotels = CRITICAL
- [ ] Demo scenario: ORD winter connection with 15 hotels @ $145

---

## 🎯 Key Insights for Hackathon Judges

**Differentiation:**
> "Most flight apps give you a risk score and leave you stranded. FlightRiskRadar validates whether you CAN ACTUALLY recover from that risk and adjusts the severity accordingly. An 85/100 risk score with 15 available hotels is MANAGEABLE. The same 85/100 with zero hotels is CRITICAL."

**TBO Value Proposition:**
> "By integrating TBO's real-time inventory, we transform risk scores from academic numbers into actionable intelligence. This drives TBO bookings by presenting hotels exactly when travelers need them most - when they're staring at a high-risk connection."

**User Experience:**
> "Users don't want to be told 'your flight is risky.' They want to know: 'Your flight is risky BUT here's your $145 safety net hotel' vs 'Your flight is risky AND there's nowhere to stay - book a different route.'"

---

**Document Owner:** FlightRiskRadar Team  
**Last Updated:** February 26, 2026  
**Status:** Ready for Implementation  
**Next Review:** After MVP deployment
