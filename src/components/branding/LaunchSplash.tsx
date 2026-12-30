import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { AppText } from '@/components/ui/AppText';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { Colors, Spacing } from '@/constants/theme';

const TAGLINE = 'Har Yatra Banaye Yadgaar';

/**
 * Lightweight in-app launch screen shown while the onboarding flag is read.
 * Visually continues the native splash (white background + logo) with a
 * restrained fade-in and a small activity indicator. No artificial delay.
 */
export function LaunchSplash() {
  const reducedMotion = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));

  useEffect(() => {
    if (reducedMotion) return;
    Animated.timing(opacity, {
      toValue: 1,
      duration: 250,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [opacity, reducedMotion]);

  return (
    <Animated.View style={[styles.container, { opacity }]} accessibilityLabel="Yatra Expertz loading">
      <BrandLogo width={180} height={60} />
      <View style={styles.taglineWrap}>
        <AppText variant="bodySecondary" color="textSecondary" align="center">
          {TAGLINE}
        </AppText>
      </View>
      <ActivityIndicator size="small" color={Colors.primary} style={styles.spinner} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    padding: Spacing.xl,
  },
  taglineWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.lg,
  },
  spinner: {
    marginTop: Spacing.sm,
  },
});
