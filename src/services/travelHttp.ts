import { Platform } from 'react-native';

import { getApiBaseUrl } from '@/config/environment';
import { getAccessToken } from '@/services/sessionManager';
import { fetchWithTimeout } from '@/services/fetchWithTimeout';

/**
 * Shared HTTP helper for the Phase 10 travel catalog adapters
 * (packages / events+experiences / offers). Each domain service passes its
 * own module gate — a disabled module throws before any network call.
 * Same-origin paths only; Bearer attached when a traveller session exists.
 */

const BASE_URL = getApiBaseUrl();

export class TravelApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'TravelApiError';
    this.status = status;
    this.code = code;
  }
}

export async function travelRequest<T>(
  enabled: boolean,
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
  signal?: AbortSignal
): Promise<T> {
  if (!enabled) {
    throw new TravelApiError(0, 'This travel service is not configured for this build.');
  }
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new TravelApiError(0, 'Invalid API path');
  }
  const accessToken = getAccessToken();
  const res = await fetchWithTimeout(`${BASE_URL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'X-Client-Platform': Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });
  let data: Record<string, unknown> | null = null;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const errObj = data?.error;
    const message =
      typeof errObj === 'string'
        ? errObj
        : errObj && typeof errObj === 'object' && typeof (errObj as { message?: unknown }).message === 'string'
          ? (errObj as { message: string }).message
          : `Request failed (${res.status})`;
    const code =
      errObj && typeof errObj === 'object' && typeof (errObj as { code?: unknown }).code === 'string'
        ? (errObj as { code: string }).code
        : undefined;
    throw new TravelApiError(res.status, message, code);
  }
  return data as T;
}

export function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).map((v) => v.trim());
}

export function asNumber(value: unknown): number | undefined {
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

/** Resolve a backend-relative image path against the API origin. */
export function resolveMediaUrl(path?: string | null): string | undefined {
  if (!path || typeof path !== 'string') return undefined;
  const trimmed = path.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${BASE_URL}${trimmed}`;
  return `${BASE_URL}/${trimmed}`;
}
