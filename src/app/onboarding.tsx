import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { OnboardingPagination } from '@/components/onboarding/OnboardingPagination';
import { OnboardingSlide } from '@/components/onboarding/OnboardingSlide';
import { ONBOARDING_SLIDES, type OnboardingSlideData } from '@/constants/onboarding';
import { completeOnboarding } from '@/hooks/useOnboarding';
import { Colors, Layout, Spacing } from '@/constants/theme';

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<OnboardingSlideData>>(null);
  const [index, setIndex] = useState(0);
  const [navigating, setNavigating] = useState(false);
  const isLast = index === ONBOARDING_SLIDES.length - 1;

  const goTo = (next: number) => {
    if (navigating) return;
    const clamped = Math.max(0, Math.min(next, ONBOARDING_SLIDES.length - 1));
    listRef.current?.scrollToIndex({ index: clamped, animated: true });
    setIndex(clamped);
  };

  const finish = async () => {
    if (navigating) return;
    setNavigating(true);
    await completeOnboarding();
    router.replace('/');
  };

  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / e.nativeEvent.layoutMeasurement.width);
    setIndex(Math.max(0, Math.min(next, ONBOARDING_SLIDES.length - 1)));
  };

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, Spacing.sm) }]}>
      <View style={styles.pager}>
        <FlatList
          ref={listRef}
          data={ONBOARDING_SLIDES}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={{ width }}>
              <OnboardingSlide slide={item} />
            </View>
          )}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          bounces={false}
          onMomentumScrollEnd={onMomentumScrollEnd}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        />
      </View>

      <View style={styles.footer}>
        <View style={styles.topRow}>
          {index > 0 ? (
            <Pressable
              onPress={() => goTo(index - 1)}
              accessibilityRole="button"
              accessibilityLabel="Back"
              hitSlop={8}
              style={({ pressed }) => [styles.iconAction, pressed && styles.pressed]}>
              <AppIcon name="back" size={20} color={Colors.textSecondary} />
            </Pressable>
          ) : (
            <View style={styles.iconAction} />
          )}

          <OnboardingPagination count={ONBOARDING_SLIDES.length} index={index} />

          {isLast ? (
            <View style={styles.iconAction} />
          ) : (
            <Pressable
              onPress={finish}
              accessibilityRole="button"
              accessibilityLabel="Skip onboarding"
              hitSlop={8}
              style={({ pressed }) => [styles.skip, pressed && styles.pressed]}>
              <AppText variant="buttonSmall" color="textSecondary">
                Skip
              </AppText>
            </Pressable>
          )}
        </View>

        {isLast ? (
          <AppButton
            title="Get Started"
            onPress={finish}
            fullWidth
            disabled={navigating}
            loading={navigating}
            accessibilityLabel="Get started"
          />
        ) : (
          <AppButton
            title="Next"
            onPress={() => goTo(index + 1)}
            fullWidth
            trailingIcon="chevronRight"
            accessibilityLabel="Next"
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  pager: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.md,
    backgroundColor: Colors.surface,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: Layout.buttonHeightSmall,
  },
  iconAction: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skip: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
});
