import { getApiBaseUrl, isAuthApiEnabled } from '@/config/environment';
import { AuthError } from '@/types/auth';

/**
 * Shared authenticated HTTP client for the verified Yatraexpertz backend.
 * - Only ever calls the validated API base URL (never arbitrary hosts).
 * - Attaches Bearer tokens via the provided token provider.
 * - JSON in/out, timeout, AbortSignal cancellation, structured errors.
 */

const DEFAULT_TIMEOUT_MS = 20000;

export type ApiClientOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Bearer access token; omit for public endpoints. */
  token?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
};

export type ApiResponse<T> = {
  ok: boolean;
  status: number;
  data: T;
};

export class ApiRequestError extends Error {
  status: number;
  data: unknown;
  retryAfterSeconds?: number;

  constructor(status: number, message: string, data?: unknown, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.data = data;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const secs = Number(header);
  return Number.isFinite(secs) && secs > 0 ? secs : undefined;
}

/**
 * Low-level request. Throws ApiRequestError on non-2xx, AuthError on
 * network failure. Does NOT handle 401 refresh — callers decide.
 */
export async function apiRequest<T = unknown>(
  path: string,
  options: ApiClientOptions = {}
): Promise<ApiResponse<T>> {
  if (!isAuthApiEnabled()) {
    throw new AuthError('auth_not_configured', 'API is not configured for this build.');
  }
  const base = getApiBaseUrl();
  // Only same-origin paths are allowed — prevents token leakage to
  // arbitrary hosts or protocol-relative URLs.
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new AuthError('unknown', 'Invalid API path');
  }

  const { method = 'GET', body, token, signal, timeoutMs = DEFAULT_TIMEOUT_MS, headers } = options;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  try {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    let data: unknown = null;
    const text = await res.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }

    if (!res.ok) {
      const message =
        (data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
          ? (data as { error: string }).error
          : null) ?? `Request failed (${res.status})`;
      throw new ApiRequestError(res.status, message, data, parseRetryAfter(res.headers.get('Retry-After')));
    }
    return { ok: true, status: res.status, data: data as T };
  } catch (err) {
    if (err instanceof ApiRequestError || err instanceof AuthError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AuthError('network_error', 'The request timed out or was cancelled.');
    }
    throw new AuthError('network_error', 'Network request failed. Check your connection.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
  }
}
