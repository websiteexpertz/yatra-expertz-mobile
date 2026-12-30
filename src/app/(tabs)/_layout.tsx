import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { AppTabBar } from '@/components/layout/AppTabBar';
import { TABS } from '@/constants/navigation';
import { useOnboardingStatus } from '@/hooks/useOnboarding';

export default function TabsLayout() {
  const onboardingStatus = useOnboardingStatus();

  // First-time users go through onboarding once; the flag is persisted locally.
  if (onboardingStatus === 'pending') {
    return <Redirect href="/onboarding" />;
  }

  return (
    <Tabs
      tabBar={(props: BottomTabBarProps) => (
        <AppTabBar
          state={props.state}
          onTabPress={(routeName) => {
            const route = props.state.routes.find((r) => r.name === routeName);
            if (route) props.navigateToTab(route.key);
          }}
        />
      )}
      screenOptions={{
        headerShown: false,
      }}>
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title }} />
      ))}
    </Tabs>
  );
}
