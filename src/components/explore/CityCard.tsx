import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import type { ExploreCity } from '@/types/explore';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type CityCardProps = {
  city: ExploreCity;
  onPress?: () => void;
};

/** Compact image card for the Explore Cities tab (horizontal row). */
export function CityCard({ city, onPress }: CityCardProps) {
  const [failed, setFailed] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`Explore ${city.name}${city.stateName ? `, ${city.stateName}` : ''}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.imageWrap}>
        {city.image && !failed ? (
          <Image
            source={city.image}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={200}
            onError={() => setFailed(true)}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.fallback]}>
            <AppIcon name="location" size={22} color={Colors.textOnDark} />
          </View>
        )}
        <View style={styles.scrim} />
        <View style={styles.labelWrap}>
          <AppText variant="body" color="textOnDark" numberOfLines={1} style={styles.name}>
            {city.name}
          </AppText>
          {city.stateName ? (
            <AppText variant="caption" color="textOnDark" numberOfLines={1} style={styles.state}>
              {city.stateName}
            </AppText>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 150,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceMuted,
  },
  imageWrap: {
    height: 110,
    justifyContent: 'flex-end',
  },
  fallback: {
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(7, 59, 117, 0.4)',
  },
  labelWrap: {
    padding: Spacing.sm + 2,
    gap: 1,
  },
  name: {
    fontWeight: '600',
  },
  state: {
    opacity: 0.85,
  },
  pressed: {
    opacity: 0.85,
  },
});
