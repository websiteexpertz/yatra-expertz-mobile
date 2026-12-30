import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import type { ExploreState } from '@/types/explore';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type StateCardProps = {
  state: ExploreState;
  onPress?: () => void;
};

/** Scenic two-column state card for the Explore States grid. */
export function StateCard({ state, onPress }: StateCardProps) {
  const [failed, setFailed] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`Explore ${state.name}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.imageWrap}>
        {state.image && !failed ? (
          <Image
            source={state.image}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={200}
            onError={() => setFailed(true)}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.fallback]}>
            <AppIcon name="map" size={26} color={Colors.textOnDark} />
          </View>
        )}
        <View style={styles.scrim} />
        <View style={styles.labelWrap}>
          <AppText variant="cardTitle" color="textOnDark" numberOfLines={1}>
            {state.name}
          </AppText>
          {state.tagline ? (
            <AppText variant="caption" color="textOnDark" numberOfLines={1} style={styles.tagline}>
              {state.tagline}
            </AppText>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: '47%',
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceMuted,
  },
  imageWrap: {
    height: 120,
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
    padding: Spacing.md,
    gap: 2,
  },
  tagline: {
    opacity: 0.85,
  },
  pressed: {
    opacity: 0.85,
  },
});
