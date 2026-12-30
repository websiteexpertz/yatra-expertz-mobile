import { Platform } from 'react-native';

import { getApiBaseUrl, isAuthApiEnabled, isProfileApiEnabled } from '@/config/environment';
import { apiRequest, ApiRequestError } from '@/services/apiClient';
import { getAccessToken } from '@/services/sessionManager';
import { AuthError } from '@/types/auth';
import type {
  AccountSession,
  DeleteAccountResult,
  NotificationPreferences,
  ProfileUpdateInput,
  TravellerProfile,
} from '@/types/profile';
import { fetchWithTimeout } from '@/services/fetchWithTimeout';

/**
 * Phase 13 — Profile & account management API.
 *
 * Verified contract (isolated backend):
 *   GET    /api/user/profile               → { user, profile }
 *   PUT    /api/user/profile               → field-allowlisted profile update
 *   PATCH  /api/user/profile               → { currentPassword, newPassword }
 *   POST   /api/user/profile/image         → multipart "file" (≤4.5MB)
 *   DELETE /api/user/profile/image         → remove avatar
 *   GET    /api/user/sessions              → sanitized session list
 *   DELETE /api/user/sessions              → { id } | { all: true }
 *   POST   /api/user/email-change/request  → { newEmail, currentPassword }
 *   POST   /api/user/email-change/confirm  → { newEmail, verificationGrant, currentPassword }
 *   POST   /api/user/account/delete        → { password, confirmation:'DELETE', clientRequestId }
 *   GET    /api/about                      → public about content
 *
 * Activation: EXPO_PUBLIC_PROFILE_DATA_SOURCE=api + approved origin +
 * authenticated session. Disabled → ProfileApiError, screens show honest
 * unavailable states. Mobile-number changes are NOT offered: the SMS
 * provider is a mock upstream, so real verification is impossible.
 */

export class ProfileApiError extends Error {
  status: number;
  code?: string;
  retryAfterSeconds?: number;

  constructor(status: number, message: string, code?: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ProfileApiError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function enabled(): boolean {
  return isProfileApiEnabled() && isAuthApiEnabled();
}

function requireEnabled(): void {
  if (!enabled()) {
    throw new ProfileApiError(0, 'Profile services are not configured for this build.');
  }
}

function token(): string {
  const t = getAccessToken();
  if (!t) throw new ProfileApiError(401, 'Your session has expired. Please sign in again.');
  return t;
}

function mapError(err: unknown): ProfileApiError {
  if (err instanceof ProfileApiError) return err;
  if (err instanceof ApiRequestError) {
    return new ProfileApiError(err.status, err.message, undefined, err.retryAfterSeconds);
  }
  if (err instanceof AuthError) {
    return new ProfileApiError(err.status ?? 0, err.message, err.code);
  }
  return new ProfileApiError(0, 'Network request failed. Check your connection.');
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
}

function asString(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

function normalizeProfile(data: unknown): TravellerProfile {
  const d = asRecord(data);
  const u = asRecord(d.user);
  const p = asRecord(d.profile);
  const prefs = asRecord(p.notificationPreferences);
  const hasPrefs = Object.keys(prefs).length > 0;
  return {
    id: asString(u.id ?? u._id),
    name: asString(p.name) || asString(u.name),
    email: asString(u.email) || asString(p.email),
    mobile: asString(u.mobile),
    emailVerified: u.emailVerified === true,
    mobileVerified: u.mobileVerified === true,
    createdAt: u.createdAt ? String(u.createdAt) : undefined,
    profileImage: asString(p.profileImage) || asString(u.image),
    gender: asString(p.gender) || undefined,
    dateOfBirth: p.dateOfBirth ? String(p.dateOfBirth) : undefined,
    nationality: asString(p.nationality) || undefined,
    maritalStatus: asString(p.maritalStatus) || undefined,
    anniversaryDate: p.anniversaryDate ? String(p.anniversaryDate) : undefined,
    alternateContact: asString(p.alternateContact) || undefined,
    city: asString(p.city) || undefined,
    state: asString(p.state) || undefined,
    address: asString(p.address) || undefined,
    pinCode: asString(p.pinCode) || undefined,
    notificationPreferences: hasPrefs
      ? {
          bookingUpdates: prefs.bookingUpdates !== false,
          paymentNotifications: prefs.paymentNotifications !== false,
          tripReminders: prefs.tripReminders !== false,
          promotionalEmails: prefs.promotionalEmails === true,
        }
      : null,
  };
}

export async function fetchTravellerProfile(signal?: AbortSignal): Promise<TravellerProfile> {
  requireEnabled();
  try {
    const res = await apiRequest<unknown>('/api/user/profile', { token: token(), signal });
    return normalizeProfile(res.data);
  } catch (err) {
    throw mapError(err);
  }
}

export async function updateTravellerProfile(input: ProfileUpdateInput): Promise<TravellerProfile> {
  requireEnabled();
  try {
    const res = await apiRequest<unknown>('/api/user/profile', {
      method: 'PUT',
      token: token(),
      body: input,
    });
    // The PUT response returns the raw user_profiles doc; refetch the merged
    // view so callers always work with the canonical shape.
    void res;
    return fetchTravellerProfile();
  } catch (err) {
    throw mapError(err);
  }
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  requireEnabled();
  try {
    await apiRequest('/api/user/profile', {
      method: 'PATCH',
      token: token(),
      body: { currentPassword, newPassword },
    });
  } catch (err) {
    throw mapError(err);
  }
}

/** Multipart avatar upload — bypasses the JSON client intentionally. */
export async function uploadProfileImage(localUri: string, mimeType: string, fileName: string): Promise<string> {
  requireEnabled();
  const base = getApiBaseUrl();
  const form = new FormData();
  // React Native FormData file part.
  form.append('file', { uri: localUri, name: fileName, type: mimeType } as unknown as Blob);
  try {
    const res = await fetchWithTimeout(`${base}/api/user/profile/image`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token()}`,
        'X-Client-Platform': Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
      },
      body: form,
    });
    const data = (await res.json().catch(() => null)) as { image?: string; error?: string } | null;
    if (!res.ok || !data?.image) {
      throw new ProfileApiError(res.status, data?.error || `Upload failed (${res.status})`);
    }
    return data.image;
  } catch (err) {
    if (err instanceof ProfileApiError) throw err;
    throw mapError(err);
  }
}

export async function removeProfileImage(): Promise<void> {
  requireEnabled();
  try {
    await apiRequest('/api/user/profile/image', { method: 'DELETE', token: token() });
  } catch (err) {
    throw mapError(err);
  }
}

export async function fetchAccountSessions(signal?: AbortSignal): Promise<AccountSession[]> {
  requireEnabled();
  try {
    const res = await apiRequest<{ sessions?: unknown[] }>('/api/user/sessions', { token: token(), signal });
    return (res.data?.sessions ?? []).map((s) => {
      const r = asRecord(s);
      return {
        id: asString(r.id),
        familyId: asString(r.familyId),
        devicePlatform: asString(r.devicePlatform) || 'Unknown',
        deviceName: asString(r.deviceName),
        device: asString(r.device) || 'Unknown device',
        browser: asString(r.browser),
        ipAddress: asString(r.ipAddress),
        location: asString(r.location),
        createdAt: r.createdAt ? String(r.createdAt) : undefined,
        lastUsedAt: r.lastUsedAt ? String(r.lastUsedAt) : undefined,
        isCurrent: r.isCurrent === true,
      };
    });
  } catch (err) {
    throw mapError(err);
  }
}

export async function revokeAccountSession(sessionId: string): Promise<void> {
  requireEnabled();
  try {
    await apiRequest('/api/user/sessions', { method: 'DELETE', token: token(), body: { id: sessionId } });
  } catch (err) {
    throw mapError(err);
  }
}

export async function revokeAllAccountSessions(): Promise<void> {
  requireEnabled();
  try {
    await apiRequest('/api/user/sessions', { method: 'DELETE', token: token(), body: { all: true } });
  } catch (err) {
    throw mapError(err);
  }
}

export async function requestEmailChange(newEmail: string, currentPassword: string): Promise<{ expiresIn?: number }> {
  requireEnabled();
  try {
    const res = await apiRequest<{ expiresIn?: number }>('/api/user/email-change/request', {
      method: 'POST',
      token: token(),
      body: { newEmail: newEmail.trim(), currentPassword },
    });
    return { expiresIn: res.data?.expiresIn };
  } catch (err) {
    throw mapError(err);
  }
}

export async function confirmEmailChange(
  newEmail: string,
  verificationGrant: string,
  currentPassword: string,
): Promise<string> {
  requireEnabled();
  try {
    const res = await apiRequest<{ email?: string }>('/api/user/email-change/confirm', {
      method: 'POST',
      token: token(),
      body: { newEmail: newEmail.trim(), verificationGrant, currentPassword },
    });
    return res.data?.email || newEmail.trim();
  } catch (err) {
    throw mapError(err);
  }
}

export async function requestAccountDeletion(
  password: string,
  clientRequestId: string,
): Promise<DeleteAccountResult> {
  requireEnabled();
  try {
    const res = await apiRequest<{
      deletion?: { status?: string; requestedAt?: string; completedAt?: string | null };
    }>('/api/user/account/delete', {
      method: 'POST',
      token: token(),
      body: { password, confirmation: 'DELETE', clientRequestId },
    });
    const d = res.data?.deletion ?? {};
    return {
      status: (d.status as DeleteAccountResult['status']) || 'completed',
      requestedAt: d.requestedAt,
      completedAt: d.completedAt ?? null,
    };
  } catch (err) {
    throw mapError(err);
  }
}

export type AboutItem = {
  id: string;
  section: string;
  title: string;
  content: string;
  order: number;
};

export async function fetchAboutContent(signal?: AbortSignal): Promise<AboutItem[]> {
  if (!isProfileApiEnabled()) return [];
  try {
    const res = await apiRequest<unknown[]>('/api/about', { signal });
    return (Array.isArray(res.data) ? res.data : []).map((item, i) => {
      const r = asRecord(item);
      return {
        id: asString(r._id) || `about-${i}`,
        section: asString(r.section),
        title: asString(r.title) || asString(r.heading),
        content: asString(r.content) || asString(r.description),
        order: typeof r.order === 'number' ? r.order : i,
      };
    });
  } catch {
    return [];
  }
}

export type { NotificationPreferences };
