/**
 * groqService.js — Groq AI client for risk explanations
 * 
 * Uses Groq's Llama 3.1 model to generate natural language
 * explanations of flight risk scores.
 * 
 * API: https://console.groq.com/docs/quickstart
 * Rate Limit: 14,400 requests/day (free tier)
 */

const axios = require('axios').default;
const logger = require('../utils/logger');
const config = require('../config');

class GroqService {
  constructor() {
    this.apiKey = config.groq?.apiKey;
    this.model = config.groq?.model || 'llama-3.1-8b-instant';
    this.baseUrl = config.groq?.baseUrl || 'https://api.groq.com/openai/v1';
    this.timeout = config.groq?.timeout || 10000;
    this.enabled = !!this.apiKey;

    if (!this.enabled) {
      logger.warn('[Groq] API key not configured - AI explanations will be templated');
    }
  }

  /**
   * Generate a natural language risk explanation
   * 
   * @param {object} params
   * @param {string} params.origin - Origin airport code
   * @param {string} params.destination - Destination airport code
   * @param {number} params.riskScore - Overall risk score (0-100)
   * @param {string} params.riskLevel - Risk level (Low/Medium/High)
   * @param {object} params.factors - Individual factor scores
   * @returns {Promise<string>} Natural language explanation
   */
  async generateRiskExplanation(params) {
    const { origin, destination, riskScore, riskLevel, factors } = params;

    // If Groq is not configured, return template explanation
    if (!this.enabled) {
      return this._generateTemplateExplanation(params);
    }

    try {
      logger.info(`[Groq] Generating risk explanation for ${origin} → ${destination}`);

      const prompt = this._buildPrompt(params);

      const response = await axios.post(
        `${this.baseUrl}/chat/completions`,
        {
          model: this.model,
          messages: [
            {
              role: 'system',
              content: 'You are a flight risk analysis expert. Provide concise, actionable explanations of flight risks in 2-3 sentences. Be direct and helpful.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.7,
          max_tokens: 200,
          top_p: 1,
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: this.timeout,
        }
      );

      const explanation = response.data.choices?.[0]?.message?.content?.trim();

      if (!explanation) {
        logger.warn('[Groq] Empty response, using template');
        return this._generateTemplateExplanation(params);
      }

      logger.info(`[Groq] Successfully generated explanation (${explanation.length} chars)`);
      return explanation;

    } catch (error) {
      if (error.response?.status === 429) {
        logger.warn('[Groq] Rate limit exceeded, using template');
      } else if (error.code === 'ECONNABORTED') {
        logger.warn('[Groq] Request timeout, using template');
      } else {
        logger.error(`[Groq] API error: ${error.message}`);
      }

      // Fallback to template
      return this._generateTemplateExplanation(params);
    }
  }

  /**
   * Build the prompt for Groq
   * @private
   */
  _buildPrompt(params) {
    const { origin, destination, riskScore, riskLevel, factors } = params;

    // Extract factor details
    const historicalScore = factors.historical?.score || 0;
    const weatherScore = factors.weather?.score || 0;
    const routeScore = factors.route?.score || 0;
    const airlineScore = factors.airline?.score || 0;

    const historicalDetails = factors.historical?.details || '';
    const weatherDetails = factors.weather?.details || '';

    return `Analyze this flight risk assessment:

Flight: ${origin} → ${destination}
Overall Risk Score: ${riskScore}/100 (${riskLevel})

Risk Factors:
- Historical Delays: ${historicalScore}/100 - ${historicalDetails}
- Weather Conditions: ${weatherScore}/100 - ${weatherDetails}
- Route Reliability: ${routeScore}/100
- Airline Performance: ${airlineScore}/100

Provide a clear, 2-3 sentence explanation of the key risk factors and what travelers should consider.`;
  }

  /**
   * Generate a template-based explanation when AI is unavailable
   * @private
   */
  _generateTemplateExplanation(params) {
    const { origin, destination, riskScore, riskLevel, factors } = params;

    // Find the dominant risk factor
    const factorScores = [
      { name: 'historical delays', score: factors.historical?.score || 0 },
      { name: 'weather conditions', score: factors.weather?.score || 0 },
      { name: 'route reliability', score: factors.route?.score || 0 },
      { name: 'airline performance', score: factors.airline?.score || 0 },
    ];

    factorScores.sort((a, b) => b.score - a.score);
    const topFactor = factorScores[0];

    // Build explanation
    let explanation = `This ${origin} → ${destination} flight has a ${riskLevel.toLowerCase()} risk score of ${riskScore}/100. `;

    if (topFactor.score >= 50) {
      explanation += `The primary concern is ${topFactor.name} (${topFactor.score}/100). `;
    } else {
      explanation += `All risk factors are relatively low. `;
    }

    // Add recommendation
    if (riskScore >= 70) {
      explanation += `Travel insurance and flexible booking options are strongly recommended.`;
    } else if (riskScore >= 40) {
      explanation += `Consider purchasing travel insurance for peace of mind.`;
    } else {
      explanation += `This appears to be a relatively reliable flight option.`;
    }

    return explanation;
  }

  /**
   * Check if Groq AI is enabled and configured
   */
  isEnabled() {
    return this.enabled;
  }
}

module.exports = new GroqService();
