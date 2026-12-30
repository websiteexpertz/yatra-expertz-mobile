import { Alert, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { AppCard } from '@/components/ui/AppCard';
import { AppText } from '@/components/ui/AppText';
import { MenuRow } from '@/components/travel/MenuRow';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProfileGate } from '@/components/profile/ProfileGate';
import { useAuth } from '@/context/AuthContext';
import { logoutAll } from '@/services/authApi';
import { getAccessToken } from '@/services/sessionManager';
import { Spacing } from '@/constants/theme';

export default function SecurityScreen() {
  const { status, user, logout, mockAuth } = useAuth();
  const authenticated = status === 'authenticated' && Boolean(user);

  const signOutAll = () => {
    Alert.alert(
      'Sign out of all devices',
      'This signs you out everywhere, including this device. You will need to sign in again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out Everywhere',
          style: 'destructive',
          onPress: async () => {
            if (!mockAuth) {
              const token = getAccessToken();
              if (token) await logoutAll(token).catch(() => false);
            }
            await logout();
          },
        },
      ],
    );
  };

  return (
    <ProfileGate title="Account Security" subtitle="Password and session controls" authenticated={authenticated}>
      <ScreenContainer scroll>
        <PageHeader title="Account Security" subtitle="Password and session controls" showBack />
        <View style={styles.section}>
          <AppCard padding="none" style={styles.cardPad}>
            <MenuRow
              icon="shield"
              title="Change Password"
              description="Update your password from this device"
              onPress={() => router.push('/account/change-password')}
            />
            <MenuRow
              icon="refresh"
              title="Forgot Password"
              description="Reset your password using a verification code"
              onPress={() => router.push('/forgot-password')}
              showDivider={false}
            />
          </AppCard>
        </View>

        <View style={styles.section}>
          <AppText variant="cardTitle" style={styles.sectionTitle}>
            Sessions
          </AppText>
          <AppCard padding="none" style={styles.cardPad}>
            <MenuRow
              icon="users"
              title="Manage Sessions"
              description="View and revoke signed-in devices"
              onPress={() => router.push('/account/sessions')}
            />
            <MenuRow
              icon="logout"
              title="Sign Out of All Devices"
              description="Immediately ends every active session"
              destructive
              onPress={signOutAll}
              showDivider={false}
            />
          </AppCard>
        </View>

        <AppText variant="caption" color="textMuted" style={styles.note}>
          Changing your password signs out all devices. Two-factor authentication and biometric
          sign-in are not available in this version.
        </AppText>
      </ScreenContainer>
    </ProfileGate>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionTitle: {
    marginLeft: Spacing.xs,
  },
  cardPad: {
    paddingHorizontal: Spacing.md,
  },
  note: {
    marginTop: Spacing.lg,
    marginHorizontal: Spacing.xs,
  },
});
