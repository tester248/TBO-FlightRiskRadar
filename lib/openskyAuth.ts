/**
 * lib/openskyAuth.ts
 *
 * OAuth 2.0 client_credentials token manager for OpenSky Network.
 *
 * Uses the Keycloak-based identity provider:
 *   https://auth.opensky-network.org/auth/realms/opensky-network/...
 *
 * Architecture rules:
 *  - Server-only — credentials accessed via process.env exclusively
 *  - In-memory token cache with automatic refresh
 *  - Returns null on any failure — never throws
 */

// ─────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────

/** Shape of the Keycloak token endpoint response */
interface OAuthTokenResponse {
  access_token: string;
  expires_in: number;       // seconds until expiry
  token_type: string;
  scope: string;
}

/** Internal token cache record */
interface TokenCache {
  accessToken: string;
  /** Unix epoch ms at which the token should be treated as expired */
  expiresAt: number;
}

// ─────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────

/**
 * Keycloak token endpoint for OpenSky Network.
 * NOTE: The legacy /oauth/token endpoint does NOT support new accounts.
 *       New accounts must use this Keycloak URL.
 */
const TOKEN_URL =
  "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token";

/** Refresh the token this many milliseconds before it actually expires */
const EXPIRY_BUFFER_MS = 60_000; // 1 minute

/** HTTP timeout for the token request */
const TIMEOUT_MS = 10_000; // 10 seconds

// ─────────────────────────────────────────────────────────
// Module-scoped singleton cache
// ─────────────────────────────────────────────────────────

let tokenCache: TokenCache | null = null;

// ─────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────

/**
 * Returns a valid Bearer access token for the OpenSky REST API.
 *
 * - Re-uses the cached token if it has not expired yet.
 * - Automatically fetches a new token when the cache is empty or stale.
 * - OpenSky tokens expire every 30 minutes; this module refreshes 1 min early.
 *
 * @returns  Access token string, or `null` on any failure.
 */
export async function getOpenSkyToken(): Promise<string | null> {
  // ── 1. Return cached token if still valid ────────────
  if (tokenCache !== null && Date.now() < tokenCache.expiresAt) {
    return tokenCache.accessToken;
  }

  // ── 2. Validate env vars before network call ─────────
  const clientId = process.env.OPENSKY_CLIENT_ID;
  const clientSecret = process.env.OPENSKY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.warn(
      "[OpenSkyAuth] OPENSKY_CLIENT_ID or OPENSKY_CLIENT_SECRET is not set. " +
        "Skipping OpenSky authentication.",
    );
    return null;
  }

  // ── 3. Exchange credentials for a token ──────────────
  try {
    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    });

    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!response.ok) {
      console.warn(
        `[OpenSkyAuth] Token request failed — HTTP ${response.status} ${response.statusText}`,
      );
      return null;
    }

    const data = (await response.json()) as OAuthTokenResponse;

    // Cache the token with an adjusted expiry
    tokenCache = {
      accessToken: data.access_token,
      expiresAt: Date.now() + data.expires_in * 1_000 - EXPIRY_BUFFER_MS,
    };

    return tokenCache.accessToken;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[OpenSkyAuth] Token exchange failed: ${message}`);
    return null;
  }
}

/**
 * Evicts the cached token, forcing a fresh fetch on the next call.
 * Call this when an API route receives a 401 from OpenSky.
 */
export function invalidateOpenSkyToken(): void {
  tokenCache = null;
}
