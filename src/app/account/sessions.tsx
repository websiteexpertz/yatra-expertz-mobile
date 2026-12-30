import { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { AppCard } from '@/components/ui/AppCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProfileGate } from '@/components/profile/ProfileGate';
import { useAuth } from '@/context/AuthContext';
import {
  fetchAccountSessions,
  ProfileApiError,
  revokeAccountSession,
  revokeAllAccountSessions,
} from '@/services/profileApi';
import type { AccountSession } from '@/types/profile';
import { createRequestGuard } from '@/utils/requestGuard';
import { Colors, Spacing } from '@/constants/theme';

function formatWhen(iso?: string): string {
  if (!iso) return 'Unknown';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function sessionLabel(s: AccountSession): string {
  const platform = s.devicePlatform && s.devicePlatform !== 'Unknown' ? s.devicePlatform : '';
  const name = s.deviceName || s.device || 'Unknown device';
  return platform ? `${name} · ${platform}` : name;
}

export default function SessionsScreen() {
  const { status, user, logout } = useAuth();
  const authenticated = status === 'authenticated' && Boolean(user);

  const [sessions, setSessions] = useState<AccountSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [guard] = useState(() => createRequestGuard());

  const load = useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    const session = guard.begin();
    if (mode === 'refresh') setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const list = await fetchAccountSessions(session.signal);
      if (session.stale()) return;
      setSessions(list);
    } catch (e) {
      if (session.stale()) return;
      setError(e instanceof ProfileApiError ? e.message : 'Could not load sessions.');
    } finally {
      if (!session.stale()) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [guard]);

  useEffect(() => {
    const g = guard;
    void Promise.resolve().then(() => load('initial'));
    return () => g.invalidate();
  }, [guard, load]);

  const revoke = (s: AccountSession) => {
    Alert.alert('Revoke session', `Sign out ${sessionLabel(s)}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Revoke',
        style: 'destructive',
        onPress: async () => {
          setRevoking(s.id);
          try {
            await revokeAccountSession(s.id);
            await load('refresh');
          } catch (e) {
            Alert.alert('Could not revoke', e instanceof ProfileApiError ? e.message : 'Please try again.');
          } finally {
            setRevoking(null);
          }
        },
      },
    ]);
  };

  const revokeAll = () => {
    Alert.alert(
      'Sign out everywhere',
      'This ends every session on every device, including this one. You will need to sign in again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out Everywhere',
          style: 'destructive',
          onPress: async () => {
            try {
              await revokeAllAccountSessions();
            } finally {
              await logout();
            }
          },
        },
      ],
    );
  };

  const content = (
    <ScreenContainer scroll={false}>
      <PageHeader title="Sessions" subtitle="Devices signed in to your account" showBack />
      {loading ? (
        <LoadingState label="Loading sessions…" />
      ) : error ? (
        <EmptyState icon="error" title="Could not load sessions" message={error} actionLabel="Retry" onAction={() => void load()} />
      ) : sessions.length === 0 ? (
        <EmptyState icon="users" title="No active sessions" message="There are no signed-in sessions to show." />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh')} tintColor={Colors.primary} />}>
          {sessions.map((s) => (
            <AppCard key={s.id || s.familyId} padding="md" style={styles.sessionCard}>
              <View style={styles.sessionHeader}>
                <View style={styles.sessionText}>
                  <AppText variant="body" color="textPrimary" numberOfLines={1}>
                    {sessionLabel(s)}
                  </AppText>
                  {s.isCurrent ? <StatusBadge status="confirmed" label="This device" /> : null}
                </View>
              </View>
              <AppText variant="caption" color="textSecondary">
                Last active {formatWhen(s.lastUsedAt || s.createdAt)}
                {s.createdAt ? ` · Signed in ${formatWhen(s.createdAt)}` : ''}
              </AppText>
              {!s.isCurrent ? (
                <AppButton
                  title={revoking === s.id ? 'Revoking…' : 'Revoke'}
                  variant="outline"
                  size="small"
                  loading={revoking === s.id}
                  onPress={() => revoke(s)}
                  style={styles.revoke}
                />
              ) : null}
            </AppCard>
          ))}
          <AppButton
            title="Sign Out of All Devices"
            variant="destructive"
            onPress={revokeAll}
            style={styles.signOutAll}
          />
          <AppText variant="caption" color="textMuted" align="center" style={styles.note}>
            Session details show only what the server records — device platform and activity time.
          </AppText>
        </ScrollView>
      )}
    </ScreenContainer>
  );

  return (
    <ProfileGate title="Sessions" subtitle="Devices signed in to your account" authenticated={authenticated}>
      {content}
    </ProfileGate>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.md,
    paddingBottom: Spacing.huge,
  },
  sessionCard: {
    gap: Spacing.xs,
  },
  sessionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sessionText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  revoke: {
    alignSelf: 'flex-start',
    marginTop: Spacing.xs,
  },
  signOutAll: {
    marginTop: Spacing.sm,
  },
  note: {
    marginTop: Spacing.sm,
  },
});
