import { StyleSheet, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

export type CarouselPaginationProps = {
  count: number;
  index: number;
};

export function CarouselPagination({ count, index }: CarouselPaginationProps) {
  return (
    <View style={styles.row} accessibilityLabel={`Slide ${index + 1} of ${count}`}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={[styles.dot, i === index ? styles.dotActive : styles.dotIdle]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.overlayLight,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xxs,
  },
  dot: {
    height: 5,
    borderRadius: Radius.pill,
  },
  dotActive: {
    width: 16,
    backgroundColor: Colors.surface,
  },
  dotIdle: {
    width: 5,
    backgroundColor: Colors.overlayLight,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
  },
});
