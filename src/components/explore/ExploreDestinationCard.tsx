import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { categoryLabel } from '@/constants/explore';
import type { ExploreDestination } from '@/types/explore';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type ExploreDestinationCardProps = {
  destination: ExploreDestination;
  onPress?: () => void;
};

/** Compact horizontal destination row used by the Explore Destinations tab. */
export function ExploreDestinationCard({ destination, onPress }: ExploreDestinationCardProps) {
  const [failed, setFailed] = useState(false);
  const meta = [destination.cityName, destination.stateName].filter(Boolean).join(', ');
  const category = categoryLabel(destination.category);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`Explore ${destination.name}${meta ? `, ${meta}` : ''}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.thumbWrap}>
        {destination.image && !failed ? (
          <Image
            source={destination.image}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={200}
            onError={() => setFailed(true)}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.fallback]}>
            <AppIcon name="location" size={20} color={Colors.textOnDark} />
          </View>
        )}
      </View>
      <View style={styles.textWrap}>
        <AppText variant="cardTitle" numberOfLines={1}>
          {destination.name}
        </AppText>
        {meta ? (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {meta}
          </AppText>
        ) : null}
        {category ? (
          <View style={styles.categoryChip}>
            <AppText variant="caption" color="primary" style={styles.categoryText}>
              {category}
            </AppText>
          </View>
        ) : null}
      </View>
      {onPress ? <AppIcon name="chevronRight" size={18} color={Colors.textMuted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.sm,
  },
  thumbWrap: {
    width: 72,
    height: 72,
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: Colors.primaryLight,
  },
  fallback: {
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  categoryChip: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 1,
    marginTop: 2,
  },
  categoryText: {
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.85,
  },
});
