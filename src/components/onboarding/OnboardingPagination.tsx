import { StyleSheet, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

export type OnboardingPaginationProps = {
  count: number;
  index: number;
};

export function OnboardingPagination({ count, index }: OnboardingPaginationProps) {
  return (
    <View
      style={styles.row}
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${index + 1} of ${count}`}>
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          style={[styles.dot, i === index ? styles.dotActive : styles.dotIdle]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  dot: {
    height: 6,
    borderRadius: Radius.pill,
  },
  dotActive: {
    width: 22,
    backgroundColor: Colors.primary,
  },
  dotIdle: {
    width: 6,
    backgroundColor: Colors.borderStrong,
  },
});
