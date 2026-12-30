import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { LaunchSplash } from '@/components/branding/LaunchSplash';
import { PushNotificationsManager } from '@/components/notifications/PushNotificationsManager';
import { AuthProvider } from '@/context/AuthContext';
import { BookingDraftProvider } from '@/context/BookingContext';
import { PackageDraftProvider } from '@/context/PackageDraftContext';
import { TransportDraftProvider } from '@/context/TransportDraftContext';
import { useOnboardingStatus } from '@/hooks/useOnboarding';
import { Colors } from '@/constants/theme';

export default function RootLayout() {
  const onboardingStatus = useOnboardingStatus();

  // Hold the branded launch screen until the local onboarding flag is read —
  // prevents flashing Home for first-time users. No artificial delay.
  if (onboardingStatus === 'loading') {
    return (
      <>
        <StatusBar style="dark" />
        <LaunchSplash />
      </>
    );
  }

  return (
    <AuthProvider>
      <BookingDraftProvider>
      <TransportDraftProvider>
      <PackageDraftProvider>
      <PushNotificationsManager />
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.background },
          animation: 'slide_from_right',
        }}>
        <Stack.Screen
          name="onboarding"
          options={{ animation: 'fade', gestureEnabled: false }}
        />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(auth)" />
      </Stack>
      </PackageDraftProvider>
      </TransportDraftProvider>
      </BookingDraftProvider>
    </AuthProvider>
  );
}
