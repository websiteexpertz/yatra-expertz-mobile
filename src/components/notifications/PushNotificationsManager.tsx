import { useEffect, useRef } from 'react';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';

import { isProfileApiEnabled, isTripsApiEnabled } from '@/config/environment';
import { useAuth } from '@/context/AuthContext';
import { fetchTravellerProfile } from '@/services/profileApi';
import {
  cancelAllTripReminders,
  clearNotificationBadge,
  configureNotificationHandler,
  loginPathForNotification,
  notificationPathFromData,
  notificationPathRequiresAuth,
  syncPushRegistration,
  syncTripReminders,
} from '@/services/pushNotifications';
import { fetchMyTrips } from '@/services/tripsApi';

/**
 * Phase 15 — mounts the notification runtime inside the authenticated tree:
 *   - foreground presentation handler
 *   - push token registration / refresh on auth changes
 *   - notification tap → validated deep-link navigation
 *   - local scheduled trip reminders (respects the tripReminders preference)
 *
 * Renders nothing. All failures are swallowed — notifications must never
 * break auth, booking or payment flows.
 */
export function PushNotificationsManager() {
  const { status, user, mockAuth } = useAuth();
  const userId = user?.id ?? null;
  const authStatusRef = useRef(status);
  useEffect(() => {
    authStatusRef.current = status;
  }, [status]);

  // Foreground handler — once per process.
  useEffect(() => {
    configureNotificationHandler();
  }, []);

  // Token registration on login / app start; forced re-register when the
  // native device push token rotates.
  useEffect(() => {
    if (status !== 'authenticated' || !userId || mockAuth) return;
    void syncPushRegistration(userId);
    const sub = Notifications.addPushTokenListener(() => {
      void syncPushRegistration(userId, { force: true });
    });
    return () => sub.remove();
  }, [status, userId, mockAuth]);

  // Local reminders belong to a session — drop them for guests.
  useEffect(() => {
    if (status === 'guest') void cancelAllTripReminders();
  }, [status]);

  // Reconcile scheduled local reminders with upcoming trips. Gated by the
  // server-persisted tripReminders preference when the profile API is live.
  useEffect(() => {
    if (status !== 'authenticated' || !userId || mockAuth) return;
    let cancelled = false;
    void (async () => {
      try {
        if (!isTripsApiEnabled()) return;
        if (isProfileApiEnabled()) {
          const profile = await fetchTravellerProfile();
          if (profile.notificationPreferences?.tripReminders === false) {
            await cancelAllTripReminders();
            return;
          }
        }
        const feed = await fetchMyTrips();
        if (cancelled) return;
        await syncTripReminders(feed.records, true);
      } catch {
        // Reminder sync is best-effort.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, userId, mockAuth]);

  // Tap handling — warm responses and the cold-start response.
  useEffect(() => {
    const navigate = (rawData: unknown) => {
      const path = notificationPathFromData(rawData);
      if (!path) return;
      void clearNotificationBadge();
      if (notificationPathRequiresAuth(path) && authStatusRef.current !== 'authenticated') {
        router.push(loginPathForNotification(path) as never);
        return;
      }
      router.push(path as never);
    };

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      navigate(response.notification.request.content.data);
    });

    try {
      const last = Notifications.getLastNotificationResponse();
      if (last) {
        navigate(last.notification.request.content.data);
        Notifications.clearLastNotificationResponse();
      }
    } catch {
      // Unavailable on this platform — the listener covers warm taps.
    }

    return () => sub.remove();
  }, []);

  return null;
}
