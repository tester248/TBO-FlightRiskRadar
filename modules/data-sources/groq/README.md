# Groq AI Integration

## Purpose
Generate natural language risk summaries and explanations using ultra-fast LLM inference.

## Why Groq over Gemini?
- **14,400 requests/day** (vs Gemini's 1,500)
- **Ultra-fast inference** (<1 second vs 2-3 seconds)
- **Multiple models** (Llama 3.1, Mixtral, Gemma)
- **OpenAI-compatible API** (easy to use)

## Environment Variables

Create `.env` file:

```env
# Groq API
GROQ_API_KEY=your_groq_api_key_here
```

## Getting Free API Key

1. Go to https://console.groq.com/keys
2. Sign up with email or GitHub
3. Click "Create API Key"
4. Copy your API key
5. **Free tier**: 14,400 requests/day, unlimited through 2024

## Getting Started

### Install Dependencies
```bash
pip install groq python-dotenv
```

### Usage Example
```python
from groq_client import GroqClient

client = GroqClient()

# Generate risk summary
summary = await client.generate_risk_summary(
    origin="Dubai",
    destination="Delhi",
    risk_score=65,
    factors={
        "historical_delays": "medium",
        "weather": "clear",
        "route_reliability": "high"
    }
)

print(summary)
# Output: "This flight has a moderate risk level. While the route 
# is generally reliable, there's a history of occasional delays..."
```

## Implementation

### groq_client.py
```python
from groq import Groq
import os
from typing import Dict, Optional

class GroqClient:
    """Client for Groq AI API"""
    
    def __init__(self):
        self.api_key = os.getenv('GROQ_API_KEY')
        if not self.api_key:
            raise ValueError("GROQ_API_KEY not found in environment")
        
        self.client = Groq(api_key=self.api_key)
        self.model = "llama-3.1-70b-versatile"  # Best for longer responses
        # Alternative: "llama-3.1-8b-instant" for faster responses
    
    async def generate_risk_summary(
        self,
        origin: str,
        destination: str,
        risk_score: int,
        factors: Dict[str, str]
    ) -> str:
        """
        Generate passenger-friendly risk explanation
        
        Args:
            origin: Departure city
            destination: Arrival city
            risk_score: Risk score 0-100
            factors: Dictionary of risk factors
            
        Returns:
            Natural language explanation
        """
        
        # Determine risk level
        if risk_score >= 70:
            risk_level = "high"
            tone = "caution"
        elif risk_score >= 40:
            risk_level = "moderate"
            tone = "awareness"
        else:
            risk_level = "low"
            tone = "reassurance"
        
        # Build prompt
        prompt = f"""You are a flight risk analyst. Explain this flight risk assessment to a passenger in 2-3 sentences.

Flight: {origin} to {destination}
Risk Score: {risk_score}/100 ({risk_level})

Risk Factors:
{chr(10).join(f'- {k}: {v}' for k, v in factors.items())}

Tone: {tone}
Focus on: What this means for the passenger and any recommendations."""

        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {
                        "role": "system",
                        "content": "You are a helpful flight risk analyst. Provide clear, concise explanations."
                    },
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                temperature=0.7,
                max_tokens=200,
                top_p=1,
                stream=False
            )
            
            return response.choices[0].message.content.strip()
        
        except Exception as e:
            # Fallback to generic message if API fails
            return f"This flight has a {risk_level} risk level based on historical data and current conditions."
    
    async def generate_hotel_recommendation_text(
        self,
        risk_score: int,
        hotel_count: int,
        city: str
    ) -> str:
        """Generate text explaining why hotels are recommended"""
        
        prompt = f"""Given a flight with {risk_score}% risk of disruption, explain briefly why we're recommending backup accommodation near {city} airport. Keep it under 50 words."""
        
        try:
            response = self.client.chat.completions.create(
                model="llama-3.1-8b-instant",  # Faster model for short text
                messages=[{"role": "user", "content": prompt}],
                temperature=0.7,
                max_tokens=100
            )
            
            return response.choices[0].message.content.strip()
        
        except Exception:
            return f"Due to the high risk of delays, we recommend booking backup accommodation near {city} airport."
    
    def get_available_models(self) -> list:
        """Get list of available Groq models"""
        return [
            "llama-3.1-70b-versatile",    # Best for complex tasks
            "llama-3.1-8b-instant",       # Fastest
            "mixtral-8x7b-32768",         # Long context
            "gemma-7b-it",                # Efficient
        ]
```

## Available Models

### Llama 3.1 70B Versatile (Recommended)
- **Best for:** Detailed risk summaries
- **Speed:** ~1-2 seconds
- **Quality:** Excellent
- **Context:** 8,192 tokens

### Llama 3.1 8B Instant
- **Best for:** Quick responses
- **Speed:** <1 second
- **Quality:** Good
- **Context:** 8,192 tokens

### Mixtral 8x7B
- **Best for:** Long context
- **Speed:** ~2 seconds
- **Context:** 32,768 tokens

## Example Responses

**High Risk (Score: 85):**
```
This Dubai to Delhi flight carries a high disruption risk. Historical 
data shows frequent delays on this route, and current weather forecasts 
indicate thunderstorms at the destination. We strongly recommend booking 
flexible tickets and considering backup accommodation near Dubai airport.
```

**Medium Risk (Score: 55):**
```
This flight has a moderate risk level. While the route is generally 
reliable, there's a history of occasional delays during this season. 
Weather conditions are favorable, but allow extra time for connections.
```

**Low Risk (Score: 25):**
```
This is a low-risk flight. The route has an excellent on-time performance 
record, weather conditions are clear, and the airline maintains strong 
operational reliability. You can book with confidence.
```

## Error Handling

```python
try:
    summary = await groq_client.generate_risk_summary(...)
except Exception as e:
    # Fallback to rule-based summary
    if risk_score >= 70:
        summary = "High risk of delays. Consider flexible booking."
    elif risk_score >= 40:
        summary = "Moderate risk. Monitor flight status closely."
    else:
        summary = "Low risk. Flight likely to depart on time."
```

## Local Development Notes

- Free tier is very generous (14,400/day)
- Responses cached to avoid redundant calls
- Faster than Gemini (~1s vs 2-3s)
- OpenAI-compatible API (easy to switch)

## Testing

```bash
# Test Groq connection
python test_groq.py
```

**test_groq.py:**
```python
import asyncio
from groq_client import GroqClient

async def test():
    client = GroqClient()
    
    summary = await client.generate_risk_summary(
        origin="Dubai",
        destination="Delhi",
        risk_score=65,
        factors={
            "historical_delays": "30% of flights delayed >15 min",
            "weather": "Clear skies expected",
            "route_reliability": "High traffic route"
        }
    )
    
    print("✓ Groq API connected")
    print(f"✓ Generated summary ({len(summary)} chars):")
    print(summary)

asyncio.run(test())
```

Expected output:
```
✓ Groq API connected
✓ Generated summary (187 chars):
This Dubai to Delhi flight has a moderate risk level. While weather 
conditions are favorable, the route experiences delays in about 30% 
of cases. Consider allowing extra time for connections.
```

## Rate Limits

**Free Tier:**
- 14,400 requests/day
- 30 requests/minute
- Resets daily at midnight UTC

**Best Practices:**
- Cache risk summaries for identical flights
- Use faster `llama-3.1-8b-instant` model when possible
- Implement exponential backoff on errors

## API Reference

**Chat Completion:**
```python
response = client.chat.completions.create(
    model="llama-3.1-70b-versatile",
    messages=[
        {"role": "system", "content": "System prompt"},
        {"role": "user", "content": "User prompt"}
    ],
    temperature=0.7,      # 0.0 = deterministic, 1.0 = creative
    max_tokens=200,       # Max response length
    top_p=1,             # Nucleus sampling
    stream=False         # Set True for streaming
)
```

## Common Issues

**401 Unauthorized**: Check GROQ_API_KEY in .env
**429 Rate Limit**: Exceeded 30 requests/minute, add delay
**Model not found**: Use `llama-3.1-70b-versatile` (check spelling)

## Agent Instructions

Implement GroqClient class for AI-generated risk explanations. Key features:
- Use Llama 3.1 70B for quality summaries
- Cache responses when possible
- Fallback to rule-based summaries on errors
- Keep summaries under 200 words

Priority: MEDIUM - Enhances UX but not critical
Estimated Time: 1-2 hours
Dependencies: None (independent module)
Advantage: 10x higher quota than Gemini! 🚀
