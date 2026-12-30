import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import type { OnboardingSlideData } from '@/constants/onboarding';
import { Colors, Spacing } from '@/constants/theme';

export function OnboardingSlide({ slide }: { slide: OnboardingSlideData }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.slide}>
      <View style={[styles.imageWrap, { paddingTop: insets.top }]}>
        <Image
          source={slide.image}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
          accessibilityLabel=""
          accessible={false}
        />
      </View>
      <View style={styles.content}>
        <AppText variant="pageTitle" color="deepNavy">
          {slide.title}
        </AppText>
        <AppText variant="body" color="textSecondary" style={styles.description}>
          {slide.description}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slide: {
    flex: 1,
  },
  imageWrap: {
    flex: 1.15,
    backgroundColor: Colors.skyBlue,
    overflow: 'hidden',
  },
  content: {
    flex: 1,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    gap: Spacing.md,
  },
  description: {
    lineHeight: 22,
  },
});
