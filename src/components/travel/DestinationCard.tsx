import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type DestinationCardProps = {
  name: string;
  state?: string;
  image?: number | string;
  layout?: 'vertical' | 'horizontal';
  onPress?: () => void;
};

function DestinationImage({ image, failed, setFailed, rounded }: { image?: number | string; failed: boolean; setFailed: (v: boolean) => void; rounded: boolean }) {
  return (
    <View style={[StyleSheet.absoluteFill, rounded && styles.imageRounded]}>
      {image && !failed ? (
        <Image
          source={image}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
          onError={() => setFailed(true)}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.fallback]}>
          <AppIcon name="location" size={28} color={Colors.textOnDark} />
        </View>
      )}
      <View style={styles.scrim} />
    </View>
  );
}

export function DestinationCard({ name, state, image, layout = 'vertical', onPress }: DestinationCardProps) {
  const [failed, setFailed] = useState(false);
  const horizontal = layout === 'horizontal';

  const content = horizontal ? (
    <View style={styles.rowInner}>
      <View style={styles.thumbWrap}>
        <DestinationImage image={image} failed={failed} setFailed={setFailed} rounded={false} />
      </View>
      <View style={styles.rowText}>
        <AppText variant="cardTitle" numberOfLines={1}>
          {name}
        </AppText>
        {state ? (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {state}
          </AppText>
        ) : null}
      </View>
    </View>
  ) : (
    <View style={styles.verticalInner}>
      <DestinationImage image={image} failed={failed} setFailed={setFailed} rounded={false} />
      <View style={styles.labelWrap}>
        <AppText variant="cardTitle" color="textOnDark" numberOfLines={1}>
          {name}
        </AppText>
        {state ? (
          <AppText variant="caption" color="textOnDark" numberOfLines={1} style={styles.state}>
            {state}
          </AppText>
        ) : null}
      </View>
    </View>
  );

  const a11y = `${name}${state ? `, ${state}` : ''}`;

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={a11y}
        style={({ pressed }) => [styles.card, horizontal && styles.cardHorizontal, pressed && styles.pressed]}>
        {content}
      </Pressable>
    );
  }

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={a11y}
      style={[styles.card, horizontal && styles.cardHorizontal]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceMuted,
    width: 150,
  },
  cardHorizontal: {
    width: '100%',
  },
  verticalInner: {
    height: 140,
    justifyContent: 'flex-end',
  },
  imageRounded: {
    borderRadius: Radius.lg,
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
    backgroundColor: 'rgba(7, 59, 117, 0.35)',
  },
  labelWrap: {
    padding: Spacing.md,
    gap: 2,
  },
  state: {
    opacity: 0.85,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: Spacing.sm,
    gap: Spacing.md,
  },
  thumbWrap: {
    width: 72,
    height: 72,
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: Colors.primaryLight,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    opacity: 0.85,
  },
});
