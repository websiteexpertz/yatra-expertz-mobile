import { router } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { AppCard } from '@/components/ui/AppCard';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { MenuRow } from '@/components/travel/MenuRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { resetOnboarding } from '@/hooks/useOnboarding';
import { useAuth } from '@/context/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { isProfileApiEnabled, isAuthApiEnabled, getEnvironment, getApiBaseUrl } from '@/config/environment';
import { ProfileAvatar } from '@/components/profile/ProfileAvatar';
import { QuickActionTile } from '@/components/profile/QuickActionTile';
import { appVersionLabel } from '@/constants/profile';
import { Colors, Radius, Spacing } from '@/constants/theme';

/** Unobtrusive dev/test-backend indicator (real API auth only). */
function testBackendLabel(): string | null {
  const env = getEnvironment();
  if (env.authDataSource !== 'api' || !__DEV__) return null;
  try {
    return `Test backend · ${new URL(getApiBaseUrl()).host}`;
  } catch {
    return 'Test backend';
  }
}

export default function ProfileScreen() {
  const { status, user, logout, authAvailable, mockAuth, restoreFailed, retryRestore } = useAuth();
  const authenticated = status === 'authenticated' && Boolean(user);
  const profileEnabled = isProfileApiEnabled() && isAuthApiEnabled();
  const { profile } = useProfile(authenticated && profileEnabled);

  const resetOnboardingDev = async () => {
    await resetOnboarding();
    router.replace('/onboarding');
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => void logout() },
    ]);
  };

  // Keep the canonical auth identity in sync with the richer profile fetch
  // (name/photo) without creating a second source of truth.
  const displayName = profile?.name || user?.name;
  const displayEmail = profile?.email || user?.email;
  const avatarUrl = profile?.profileImage;

  return (
    <ScreenContainer scroll>
      {authenticated ? (
        <>
          {/* Blue profile header */}
          <View style={styles.header}>
            <ProfileAvatar name={displayName} email={displayEmail} imageUrl={avatarUrl} size={72} />
            <View style={styles.headerText}>
              <AppText variant="sectionHeading" color="textOnPrimary" numberOfLines={1}>
                {displayName || displayEmail || 'Traveller'}
              </AppText>
              {displayEmail ? (
                <AppText variant="bodySecondary" color="textOnPrimary" numberOfLines={1} style={styles.headerEmail}>
                  {displayEmail}
                </AppText>
              ) : null}
              {mockAuth ? (
                <AppText variant="caption" color="warningBackground">
                  Demo session (dev mock)
                </AppText>
              ) : null}
              {testBackendLabel() ? (
                <AppText variant="caption" color="textOnPrimary" numberOfLines={1}>
                  {testBackendLabel()}
                </AppText>
              ) : null}
            </View>
            <AppButton
              title="Edit"
              variant="secondary"
              size="small"
              onPress={() => router.push('/account/edit-profile')}
            />
          </View>

          {/* Quick actions */}
          <View style={styles.quickRow}>
            <QuickActionTile icon="trips" label="My Trips" onPress={() => router.push('/trips' as never)} />
            <QuickActionTile icon="card" label="Payments" onPress={() => router.push({ pathname: '/trips', params: { section: 'payments' } })} />
            <QuickActionTile icon="support" label="Support" onPress={() => router.push('/support')} />
          </View>

          {/* My Account */}
          <View style={styles.section}>
            <SectionHeader title="My Account" />
            <AppCard padding="none" style={styles.cardPad}>
              <MenuRow icon="profile" title="Personal Information" onPress={() => router.push('/account/personal-info')} />
              <MenuRow icon="shield" title="Account Security" onPress={() => router.push('/account/security')} />
              <MenuRow icon="mail" title="Email and Mobile Number" onPress={() => router.push('/account/contact-details')} />
              <MenuRow icon="bell" title="Notification Preferences" onPress={() => router.push('/account/preferences')} showDivider={false} />
            </AppCard>
          </View>

          {/* Help & Information */}
          <View style={styles.section}>
            <SectionHeader title="Help and Information" />
            <AppCard padding="none" style={styles.cardPad}>
              <MenuRow icon="support" title="My Support Requests" onPress={() => router.push('/support/requests')} />
              <MenuRow icon="shield" title="Privacy Policy" onPress={() => router.push('/account/privacy')} />
              <MenuRow icon="globe" title="Terms and Conditions" onPress={() => router.push('/account/terms')} />
              <MenuRow icon="info" title="About Yatra Expertz" onPress={() => router.push('/account/about')} showDivider={false} />
            </AppCard>
          </View>

          {/* Account actions */}
          <View style={styles.section}>
            <AppCard padding="none" style={styles.cardPad}>
              <MenuRow icon="delete" title="Delete Account" description="Permanently delete your account and personal data" destructive onPress={() => router.push('/account/delete-account')} />
              <MenuRow icon="logout" title="Sign Out" destructive showChevron={false} onPress={handleLogout} showDivider={false} />
            </AppCard>
          </View>
        </>
      ) : (
        <>
          {/* Guest experience */}
          <View style={styles.guestHero}>
            <ProfileAvatar size={88} />
            <AppText variant="sectionHeading" align="center">
              Your Yatra Expertz account
            </AppText>
            <AppText variant="bodySecondary" color="textSecondary" align="center">
              Sign in to manage bookings, trips, payments and support requests in one place.
            </AppText>
          </View>

          <AppCard padding="lg" style={styles.guestBenefits}>
            <AppText variant="cardTitle">What an account gives you</AppText>
            {[
              'Track all your trips, bookings and payments',
              'Raise and follow support requests',
              'Save your profile and preferences',
              'Faster checkout with saved details',
            ].map((b) => (
              <View key={b} style={styles.benefitRow}>
                <AppIcon name="checkCircle" size={16} color={Colors.success} />
                <AppText variant="bodySecondary" color="textSecondary" style={styles.benefitText}>
                  {b}
                </AppText>
              </View>
            ))}
          </AppCard>

          {restoreFailed ? (
            <AppText variant="caption" color="warning" align="center">
              Couldn’t restore your session — check your connection.
            </AppText>
          ) : null}
          {restoreFailed ? (
            <AppButton title="Retry" variant="outline" size="small" onPress={() => void retryRestore()} />
          ) : null}

          <View style={styles.guestActions}>
            <AppButton title="Sign In" onPress={() => router.push('/login?next=/profile')} fullWidth />
            <AppButton title="Create Account" variant="outline" onPress={() => router.push('/register')} fullWidth />
          </View>
          {!authAvailable ? (
            <AppText variant="caption" color="textMuted" align="center">
              Sign-in connects once an approved backend is configured.
            </AppText>
          ) : null}
          {testBackendLabel() ? (
            <AppText variant="caption" color="textMuted" align="center">
              {testBackendLabel()}
            </AppText>
          ) : null}

          {/* Guest help & legal links — no private data shown */}
          <View style={styles.section}>
            <AppCard padding="none" style={styles.cardPad}>
              <MenuRow icon="help" title="Help and Support" onPress={() => router.push('/support')} />
              <MenuRow icon="shield" title="Privacy Policy" onPress={() => router.push('/account/privacy')} />
              <MenuRow icon="globe" title="Terms and Conditions" onPress={() => router.push('/account/terms')} />
              <MenuRow icon="info" title="About Yatra Expertz" onPress={() => router.push('/account/about')} showDivider={false} />
            </AppCard>
          </View>
        </>
      )}

      {/* Version footer */}
      <AppText variant="caption" color="textMuted" align="center" style={styles.version}>
        {appVersionLabel()}
      </AppText>

      {__DEV__ ? (
        <AppCard padding="none" style={styles.devCard}>
          <MenuRow
            icon="refresh"
            title="Reset onboarding (dev only)"
            description="Clears the local onboarding flag and restarts the intro flow."
            onPress={resetOnboardingDev}
            showDivider={false}
          />
        </AppCard>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.primary,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    marginTop: Spacing.sm,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  headerEmail: {
    opacity: 0.9,
  },
  quickRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  section: {
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  cardPad: {
    paddingHorizontal: Spacing.md,
  },
  guestHero: {
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  guestBenefits: {
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  benefitText: {
    flex: 1,
  },
  guestActions: {
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  version: {
    marginTop: Spacing.xl,
  },
  devCard: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
});
