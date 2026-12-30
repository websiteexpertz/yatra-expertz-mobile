import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { getApiBaseUrl, isAuthApiEnabled, isNotificationsApiEnabled } from '@/config/environment';
import { apiRequest } from '@/services/apiClient';
import { getAccessToken } from '@/services/sessionManager';
import { safeNotificationPath } from '@/utils/safeRedirect';
import type { TripRecord } from '@/types/trips';

/**
 * Phase 15 — Push notifications & native features.
 *
 * - Expo push tokens are registered against the authenticated traveller via
 *   /api/user/push-tokens. No credentials ever live in the app.
 * - Registration is namespaced to the configured API origin so a token is
 *   never sent to a different backend.
 * - All entry points are fail-safe: notification failures never throw into
 *   auth, booking or payment flows.
 * - Local scheduled reminders mirror upcoming trips on-device; they are
 *   cancelled on logout and when the traveller disables trip reminders.
 */

const REGISTRATION_KEY = 'yatraexpertz.push.registration.v1';
const REMINDERS_KEY = 'yatraexpertz.push.tripReminders.v1';
const REMINDER_DATA_TYPE = 'yatraexpertz-trip-reminder';

/** Android channels — must exist before the permission prompt / token fetch. */
export const PUSH_CHANNELS = {
  default: 'default',
  bookingUpdates: 'booking-updates',
  payments: 'payments',
  tripReminders: 'trip-reminders',
} as const;

export type PushPermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export type PushRegistration = {
  expoPushToken: string;
  apiOrigin: string;
};

type StoredRegistration = PushRegistration & { userId?: string };

export class PushUnavailableError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'PushUnavailableError';
    this.code = code;
  }
}

let handlerConfigured = false;

/** Foreground presentation — banners + list + sound, badge managed manually. */
export function configureNotificationHandler(): void {
  if (handlerConfigured) return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/** True when this build can attempt push registration at all. */
export function pushRegistrationSupported(): boolean {
  return (
    Platform.OS !== 'web' &&
    Device.isDevice !== false &&
    isNotificationsApiEnabled() &&
    isAuthApiEnabled()
  );
}

/** Creates the Android notification channels (no-op on iOS). */
export async function ensureNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const defs: { id: string; name: string; importance: AndroidImportance }[] = [
    { id: PUSH_CHANNELS.default, name: 'General', importance: AndroidImportance.HIGH },
    { id: PUSH_CHANNELS.bookingUpdates, name: 'Booking updates', importance: AndroidImportance.HIGH },
    { id: PUSH_CHANNELS.payments, name: 'Payments and receipts', importance: AndroidImportance.HIGH },
    { id: PUSH_CHANNELS.tripReminders, name: 'Trip reminders', importance: AndroidImportance.DEFAULT },
  ];
  for (const def of defs) {
    await Notifications.setNotificationChannelAsync(def.id, {
      name: def.name,
      importance: def.importance,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#005BC4',
    }).catch(() => undefined);
  }
}

export async function getNotificationPermission(): Promise<PushPermissionState> {
  if (Platform.OS === 'web') return 'unsupported';
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status === 'granted') return 'granted';
  if (status === 'denied' && !canAskAgain) return 'denied';
  return 'undetermined';
}

/** Requests permission (channels first — required on Android 13+). */
export async function requestNotificationPermission(): Promise<PushPermissionState> {
  await ensureNotificationChannels();
  const current = await getNotificationPermission();
  if (current === 'granted' || current === 'denied') return current;
  const { status } = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  });
  return status === 'granted' ? 'granted' : 'denied';
}

function projectId(): string | undefined {
  return (
    (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) ??
    (process.env.EXPO_PUBLIC_EAS_PROJECT_ID as string | undefined)
  );
}

/** Fetches the Expo push token; throws PushUnavailableError when impossible. */
export async function getExpoPushToken(): Promise<string> {
  await ensureNotificationChannels();
  const permission = await getNotificationPermission();
  if (permission !== 'granted') {
    throw new PushUnavailableError('permission_denied', 'Notification permission is not granted.');
  }
  const id = projectId();
  try {
    const token = await Notifications.getExpoPushTokenAsync(id ? { projectId: id } : {});
    return token.data;
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'ERR_NOTIFICATIONS_NO_EXPERIENCE_ID') {
      throw new PushUnavailableError(
        'no_project_id',
        'No Expo/EAS project id is configured for this build.'
      );
    }
    throw new PushUnavailableError('token_unavailable', 'Could not obtain a push token.');
  }
}

async function readRegistration(): Promise<StoredRegistration | null> {
  try {
    const raw = await AsyncStorage.getItem(REGISTRATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredRegistration;
    // A stored token from a different API origin is never reused.
    if (!parsed?.expoPushToken || parsed.apiOrigin !== getApiBaseUrl()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function writeRegistration(reg: StoredRegistration): Promise<void> {
  try {
    await AsyncStorage.setItem(REGISTRATION_KEY, JSON.stringify(reg));
  } catch {
    // Non-fatal — registration can be retried next launch.
  }
}

async function clearRegistration(): Promise<void> {
  try {
    await AsyncStorage.removeItem(REGISTRATION_KEY);
  } catch {
    // Non-fatal.
  }
}

export type PushSyncResult =
  | { status: 'registered'; token: string }
  | { status: 'skipped'; reason: string };

/**
 * Ensures this device has a registered push token for the current user.
 * Idempotent: skips the network call when the stored token+origin already
 * match. Safe to call on every authenticated launch and on token refresh.
 */
export async function syncPushRegistration(
  userId: string,
  opts?: { force?: boolean }
): Promise<PushSyncResult> {
  if (!pushRegistrationSupported()) return { status: 'skipped', reason: 'unsupported' };
  const token = getAccessToken();
  if (!token) return { status: 'skipped', reason: 'unauthenticated' };

  try {
    const existing = await readRegistration();
    if (!opts?.force && existing && existing.userId === userId) {
      return { status: 'registered', token: existing.expoPushToken };
    }

    const expoPushToken = await getExpoPushToken();
    await apiRequest('/api/user/push-tokens', {
      method: 'POST',
      token,
      body: {
        expoPushToken,
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
        deviceName: Device.modelName || undefined,
        appVersion: Constants.expoConfig?.version || undefined,
      },
    });
    await writeRegistration({ expoPushToken, apiOrigin: getApiBaseUrl(), userId });
    return { status: 'registered', token: expoPushToken };
  } catch (err) {
    // Push registration must never break the app — report and move on.
    const reason = err instanceof PushUnavailableError ? err.code : 'registration_failed';
    return { status: 'skipped', reason };
  }
}

/**
 * Revokes this device's push token server-side. Called during logout while
 * the access token is still valid; every failure is swallowed so logout
 * always completes locally.
 */
export async function unregisterPushNotifications(): Promise<void> {
  const stored = await readRegistration();
  await clearRegistration();
  const token = getAccessToken();
  if (!stored || !token) return;
  try {
    await apiRequest('/api/user/push-tokens', {
      method: 'DELETE',
      token,
      body: { expoPushToken: stored.expoPushToken },
    });
  } catch {
    // Best-effort — the backend also reassigns tokens on next login.
  }
}

/** Sends a test notification to this account's registered devices. */
export async function sendTestPushNotification(): Promise<{ sent: number }> {
  const token = getAccessToken();
  if (!token) throw new Error('unauthenticated');
  const res = await apiRequest<{ delivered?: number }>('/api/user/push-tokens/test', {
    method: 'POST',
    token,
    body: {},
  });
  return { sent: res.data?.delivered ?? 0 };
}

// ---------------------------------------------------------------------------
// Notification tap handling
// ---------------------------------------------------------------------------

/**
 * Extracts a safe in-app path from a notification response's data payload.
 * Returns null when no usable url was provided — callers must not navigate.
 */
export function notificationPathFromData(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const url = (data as Record<string, unknown>).url;
  if (typeof url !== 'string' || !url) return null;
  const path = safeNotificationPath(url);
  // '/' is only a valid destination when the payload explicitly asked for it.
  if (path === '/' && url.trim() !== '/') return null;
  return path;
}

/** Paths that require an authenticated traveller session. */
export function notificationPathRequiresAuth(path: string): boolean {
  return (
    path.startsWith('/trip/') ||
    path === '/trips' ||
    path.startsWith('/account/') ||
    path.startsWith('/support/requests')
  );
}

/** Builds the login redirect preserving the intended destination. */
export function loginPathForNotification(path: string): string {
  return `/login?next=${encodeURIComponent(path)}`;
}

/** Clears the app icon badge where supported (iOS; no-op elsewhere). */
export async function clearNotificationBadge(): Promise<void> {
  try {
    await Notifications.setBadgeCountAsync(0);
  } catch {
    // Badge unsupported on this launcher — ignore.
  }
}

// ---------------------------------------------------------------------------
// Local scheduled trip reminders
// ---------------------------------------------------------------------------

const REMINDER_LEAD_MS = 24 * 60 * 60 * 1000; // 24h before check-in/departure
const MAX_REMINDERS = 10;
const MIN_AHEAD_MS = 15 * 60 * 1000;

function reminderTimeFor(record: TripRecord): number | null {
  // checkIn exists on accommodation trips; journeyDate/dateRange cover the
  // rest. Read defensively — TripRecord is a union-normalized shape.
  const extra = record as TripRecord & { checkIn?: string; departureAt?: string };
  const candidates = [extra.checkIn, extra.departureAt, record.journeyDate, record.dateRange?.start];
  for (const c of candidates) {
    if (!c) continue;
    const t = new Date(c).getTime();
    if (Number.isFinite(t)) return t;
  }
  return null;
}

async function writeScheduledReminders(map: Record<string, string>): Promise<void> {
  try {
    await AsyncStorage.setItem(REMINDERS_KEY, JSON.stringify(map));
  } catch {
    // Non-fatal.
  }
}

/** Cancels every locally scheduled trip reminder owned by this app. */
export async function cancelAllTripReminders(): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of scheduled) {
      const data = n.content.data as Record<string, unknown> | undefined;
      if (data?.type === REMINDER_DATA_TYPE) {
        await Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined);
      }
    }
    await writeScheduledReminders({});
  } catch {
    // Non-fatal.
  }
}

/**
 * Reconciles on-device trip reminders with the traveller's upcoming trips.
 * Schedules at most MAX_REMINDERS one-shot notifications 24h before each
 * trip start. Existing reminders are always replaced so stale entries can
 * never fire. Requires notification permission; silently skips otherwise.
 */
export async function syncTripReminders(
  records: TripRecord[],
  enabled: boolean
): Promise<number> {
  await cancelAllTripReminders();
  if (!enabled || !pushRegistrationSupported()) return 0;
  const permission = await getNotificationPermission();
  if (permission !== 'granted') return 0;

  const now = Date.now();
  const upcoming = records
    .map((r) => ({ record: r, start: reminderTimeFor(r) }))
    .filter((x): x is { record: TripRecord; start: number } =>
      Boolean(x.start && x.start > now && x.start - now <= 30 * 24 * 60 * 60 * 1000)
    )
    .sort((a, b) => a.start - b.start)
    .slice(0, MAX_REMINDERS);

  const map: Record<string, string> = {};
  for (const { record, start } of upcoming) {
    const fireAt = start - REMINDER_LEAD_MS;
    if (fireAt < now + MIN_AHEAD_MS) continue; // reminder moment already passed/imminent
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Trip reminder',
          body: `${record.title}${record.destination ? ` — ${record.destination}` : ''}`.slice(0, 180),
          data: {
            type: REMINDER_DATA_TYPE,
            url: `/trip/${encodeURIComponent(record.key)}`,
          },
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(fireAt),
          channelId: PUSH_CHANNELS.tripReminders,
        },
      });
      map[record.key] = id;
    } catch {
      // Skip individual failures — remaining reminders still schedule.
    }
  }
  await writeScheduledReminders(map);
  return Object.keys(map).length;
}
