import { refreshTokens } from '@/services/authApi';
import { readRefreshToken } from '@/services/tokenStorage';
import { AuthError, type TokenPair } from '@/types/auth';

/**
 * In-memory session manager.
 *
 * - Access token lives ONLY in memory (never persisted).
 * - Refresh token lives in SecureStore (tokenStorage).
 * - Single-flight refresh: concurrent callers share one rotation request.
 * - 409 REFRESH_IN_PROGRESS → short bounded retry (server grace window).
 * - Generation counter prevents a refresh that resolves after logout from
 *   resurrecting the session.
 */

let accessToken: string | null = null;
let accessExpiresAt = 0; // epoch ms; 0 = unknown → treat as needing refresh soon
let refreshInFlight: Promise<TokenPair> | null = null;
let generation = 0;

const REFRESH_SKEW_MS = 30_000;
const MAX_409_RETRIES = 3;
const RETRY_DELAY_MS = 1200;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessSession(tokens: TokenPair): void {
  accessToken = tokens.accessToken;
  accessExpiresAt = tokens.expiresIn ? Date.now() + tokens.expiresIn * 1000 : 0;
}

export function clearAccessSession(): void {
  accessToken = null;
  accessExpiresAt = 0;
  generation += 1; // invalidate any in-flight refresh result
}

export function isAccessTokenFresh(): boolean {
  if (!accessToken) return false;
  if (!accessExpiresAt) return true; // unknown expiry — optimistic
  return Date.now() < accessExpiresAt - REFRESH_SKEW_MS;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Obtain a valid access token, refreshing via the stored refresh token
 * when needed. Single-flight: all concurrent callers await the same
 * rotation. Throws AuthError('session_expired') when the session is
 * definitively dead; AuthError('network_error') for transient failures
 * (stored refresh token is preserved for retry).
 */
export async function ensureAccessToken(force = false): Promise<string> {
  if (!force && isAccessTokenFresh() && accessToken) return accessToken;

  if (!refreshInFlight) {
    const gen = generation;
    refreshInFlight = (async () => {
      const stored = await readRefreshToken();
      if (!stored) throw new AuthError('session_expired', 'No stored session.');
      return rotateWithRetry(stored, gen);
    })().finally(() => {
      refreshInFlight = null;
    });
  }

  // rotateWithRetry already guards against logout-during-refresh via the
  // generation counter and throws session_expired in that case.
  const tokens = await refreshInFlight;
  return tokens.accessToken;
}

async function rotateWithRetry(initial: string, gen: number): Promise<TokenPair> {
  let current = initial;
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= MAX_409_RETRIES; attempt++) {
    if (generation !== gen) throw new AuthError('session_expired', 'Session changed during refresh.');
    try {
      const tokens = await refreshTokens(current);
      if (generation !== gen) {
        // Logout raced the rotation — do not resurrect the session.
        throw new AuthError('session_expired', 'Session ended during refresh.');
      }
      setAccessSession(tokens);
      return tokens;
    } catch (err) {
      lastError = err;
      // REFRESH_IN_PROGRESS maps to rate_limited in authApi; retry only 409s.
      const is409 = err instanceof AuthError && err.code === 'rate_limited';
      if (!is409 || attempt === MAX_409_RETRIES) break;
      await sleep(RETRY_DELAY_MS * (attempt + 1));
      // A concurrent caller may have persisted the rotated replacement —
      // continue the loop with the freshest stored token.
      const latest = await readRefreshToken();
      if (latest) current = latest;
    }
  }
  throw lastError instanceof Error ? lastError : new AuthError('session_expired', 'Session expired.');
}

/** Test hook — reset module state between unit tests. */
export function __resetSessionManagerForTests(): void {
  accessToken = null;
  accessExpiresAt = 0;
  refreshInFlight = null;
  generation = 0;
}
