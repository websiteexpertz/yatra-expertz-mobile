import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, StyleSheet, Switch, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppText } from '@/components/ui/AppText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProfileGate } from '@/components/profile/ProfileGate';
import { useAuth } from '@/context/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { fetchTravellerProfile, updateTravellerProfile, ProfileApiError } from '@/services/profileApi';
import {
  getNotificationPermission,
  pushRegistrationSupported,
  requestNotificationPermission,
  sendTestPushNotification,
  syncPushRegistration,
  type PushPermissionState,
} from '@/services/pushNotifications';
import type { NotificationPreferences } from '@/types/profile';
import { Colors, Spacing } from '@/constants/theme';

type PrefKey = keyof NotificationPreferences;

const TOGGLES: { key: PrefKey; title: string; description: string; transactional: boolean; marketing?: boolean }[] = [
  {
    key: 'bookingUpdates',
    title: 'Booking updates',
    description: ' confirmations, check-in reminders and trip changes',
    transactional: true,
  },
  {
    key: 'paymentNotifications',
    title: 'Payment notifications',
    description: ' receipts and payment status for your bookings',
    transactional: true,
  },
  {
    key: 'tripReminders',
    title: 'Trip reminders',
    description: ' reminders before your check-in, departure and checkout',
    transactional: false,
  },
  {
    key: 'promotionalEmails',
    title: 'Promotional emails',
    description: ' offers, deals and travel inspiration — optional marketing',
    transactional: false,
    marketing: true,
  },
];

export default function PreferencesScreen() {
  const { status, user, updateUser } = useAuth();
  const authenticated = status === 'authenticated' && Boolean(user);
  const { profile, loading, refresh } = useProfile(authenticated);
  const [saving, setSaving] = useState<PrefKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [permission, setPermission] = useState<PushPermissionState>('undetermined');
  const [pushBusy, setPushBusy] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const prefs: NotificationPreferences = profile?.notificationPreferences ?? {
    bookingUpdates: true,
    paymentNotifications: true,
    tripReminders: true,
    promotionalEmails: false,
  };

  const pushSupported = pushRegistrationSupported();

  const refreshPermission = useCallback(async () => {
    if (!pushSupported) {
      setPermission('unsupported');
      return;
    }
    setPermission(await getNotificationPermission().catch((): PushPermissionState => 'undetermined'));
  }, [pushSupported]);

  useEffect(() => {
    // Async permission read — setState happens after the await, never
    // synchronously inside the effect body.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshPermission();
  }, [refreshPermission]);

  const enablePush = async () => {
    if (!user || pushBusy) return;
    setPushBusy(true);
    setTestResult(null);
    try {
      const state = await requestNotificationPermission();
      setPermission(state);
      if (state === 'granted') {
        await syncPushRegistration(user.id);
      } else if (state === 'denied') {
        // Permission was permanently denied — the OS requires Settings.
        await Linking.openSettings().catch(() => undefined);
      }
    } finally {
      setPushBusy(false);
    }
  };

  const runTestPush = async () => {
    if (!user || pushBusy) return;
    setPushBusy(true);
    setTestResult(null);
    try {
      const res = await sendTestPushNotification();
      setTestResult(
        res.sent > 0
          ? `Test notification sent to ${res.sent} device${res.sent === 1 ? '' : 's'}.`
          : 'No registered devices received the test notification.'
      );
    } catch {
      setTestResult('Could not send a test notification right now.');
    } finally {
      setPushBusy(false);
    }
  };

  const apply = async (key: PrefKey, value: boolean) => {
    if (!profile) return;
    setSaving(key);
    setError(null);
    try {
      await updateTravellerProfile({
        notificationPreferences: { ...prefs, [key]: value },
      });
      const fresh = await fetchTravellerProfile();
      await updateUser({ name: fresh.name || undefined });
      await refresh();
    } catch (e) {
      setError(e instanceof ProfileApiError ? e.message : 'Could not save your preferences.');
    } finally {
      setSaving(null);
    }
  };

  const toggle = useCallback(
    (key: PrefKey, value: boolean) => {
      if (saving || !profile) return;
      if (key === 'promotionalEmails' && value) {
        Alert.alert(
          'Promotional emails',
          'This opts you into marketing emails about offers and travel inspiration. You can turn this off anytime.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Opt In', onPress: () => void apply(key, value) },
          ],
        );
        return;
      }
      void apply(key, value);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [saving, profile, prefs],
  );

  return (
    <ProfileGate
      title="Notification Preferences"
      subtitle="Choose what updates you receive"
      authenticated={authenticated}>
      <ScreenContainer scroll>
        <PageHeader title="Notification Preferences" subtitle="Choose what updates you receive" showBack />
        {error ? (
          <AppText variant="bodySecondary" color="error" align="center" style={styles.error}>
            {error}
          </AppText>
        ) : null}
        <AppCard padding="none" style={styles.cardPad}>
          {TOGGLES.map((t, i) => (
            <View key={t.key} style={styles.row}>
              <View style={styles.textWrap}>
                <AppText variant="body" color="textPrimary">
                  {t.title}
                </AppText>
                <AppText variant="caption" color="textSecondary">
                  {t.description}
                  {t.marketing ? ' (marketing)' : ''}
                </AppText>
              </View>
              <Switch
                value={prefs[t.key]}
                onValueChange={(v) => void toggle(t.key, v)}
                disabled={saving !== null || loading}
                trackColor={{ false: Colors.border, true: Colors.primaryLight }}
                thumbColor={prefs[t.key] ? Colors.primary : Colors.textMuted}
                accessibilityLabel={t.title}
                accessibilityState={{ checked: prefs[t.key], disabled: saving !== null || loading }}
              />
              {i < TOGGLES.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </AppCard>

        {/* Device push permission status */}
        {pushSupported ? (
          <AppCard padding="md" style={styles.pushCard}>
            <View style={styles.pushRow}>
              <View style={styles.textWrap}>
                <AppText variant="body" color="textPrimary">
                  Push notifications
                </AppText>
                <AppText variant="caption" color="textSecondary">
                  {permission === 'granted'
                    ? 'Enabled on this device — booking, payment and trip alerts arrive instantly.'
                    : permission === 'denied'
                      ? 'Blocked at the system level. Enable notifications for Yatra Expertz in device Settings.'
                      : 'Allow notifications to receive booking, payment and trip alerts on this device.'}
                </AppText>
              </View>
              {permission !== 'granted' ? (
                <AppButton
                  title={permission === 'denied' ? 'Open Settings' : 'Enable'}
                  variant="secondary"
                  size="small"
                  onPress={() => void (permission === 'denied' ? Linking.openSettings() : enablePush())}
                  disabled={pushBusy}
                />
              ) : null}
            </View>
            {permission === 'granted' && __DEV__ ? (
              <View style={styles.testRow}>
                <AppButton
                  title="Send test notification"
                  variant="outline"
                  size="small"
                  onPress={() => void runTestPush()}
                  disabled={pushBusy}
                />
                {testResult ? (
                  <AppText variant="caption" color="textSecondary">
                    {testResult}
                  </AppText>
                ) : null}
              </View>
            ) : null}
          </AppCard>
        ) : null}

        <AppText variant="caption" color="textMuted" style={styles.note}>
          Booking confirmations, payment receipts and security alerts are
          transactional and cannot be fully disabled. Optional reminders and
          marketing respect the toggles above. Preferences are saved to your
          account and apply to every device.
        </AppText>
      </ScreenContainer>
    </ProfileGate>
  );
}

const styles = StyleSheet.create({
  error: {
    marginTop: Spacing.md,
  },
  cardPad: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
  row: {
    paddingVertical: Spacing.md,
    gap: Spacing.xs,
  },
  textWrap: {
    flex: 1,
    gap: 2,
    paddingRight: Spacing.md,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
  },
  pushCard: {
    marginTop: Spacing.lg,
  },
  pushRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  testRow: {
    marginTop: Spacing.md,
    gap: Spacing.xs,
  },
  note: {
    marginTop: Spacing.lg,
    marginHorizontal: Spacing.xs,
  },
});
