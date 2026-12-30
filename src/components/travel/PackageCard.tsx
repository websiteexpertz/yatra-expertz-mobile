import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatINR } from '@/utils/transportForm';
import type { TravelPackage } from '@/types/packages';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type PackageCardProps = {
  pkg: TravelPackage;
  /** Compact horizontal-card variant for Home/section carousels. */
  compact?: boolean;
};

/** Verified fields only — a missing price renders "Price on request". */
export function PackageCard({ pkg, compact }: PackageCardProps) {
  const inclusions = pkg.inclusions?.slice(0, 2) ?? [];
  return (
    <Pressable
      onPress={() => router.push(`/packages/${pkg.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`Package: ${pkg.title}${pkg.startingPoint ? `, ${pkg.startingPoint}` : ''}`}
      style={({ pressed }) => [
        styles.card,
        compact && styles.cardCompact,
        pressed && styles.pressed,
      ]}>
      <View style={[styles.imageWrap, compact && styles.imageWrapCompact]}>
        {pkg.image ? (
          <Image source={{ uri: pkg.image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.imageFallback]} />
        )}
        {pkg.duration ? (
          <View style={styles.durationChip}>
            <AppIcon name="clock" size={11} color={Colors.textOnPrimary} />
            <AppText variant="caption" color="textOnPrimary" style={styles.chipText}>
              {pkg.duration}
            </AppText>
          </View>
        ) : null}
        {pkg.badge ? (
          <View style={styles.badge}>
            <StatusBadge status="info" label={pkg.badge} />
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <AppText variant="cardTitle" numberOfLines={1}>
          {pkg.title}
        </AppText>
        {pkg.startingPoint || pkg.category ? (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {[pkg.startingPoint, pkg.category].filter(Boolean).join(' · ')}
          </AppText>
        ) : null}
        {inclusions.length > 0 && !compact ? (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {inclusions.join(' · ')}
          </AppText>
        ) : null}
        <View style={styles.priceRow}>
          {pkg.price ? (
            <>
              <AppText variant="buttonSmall" color="primary">
                {formatINR(pkg.price)}
              </AppText>
              <AppText variant="caption" color="textMuted">
                /person onwards
              </AppText>
            </>
          ) : (
            <AppText variant="buttonSmall" color="textSecondary">
              Price on request
            </AppText>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  cardCompact: {
    width: 240,
  },
  pressed: { opacity: 0.88 },
  imageWrap: {
    height: 140,
    backgroundColor: Colors.primaryLight,
  },
  imageWrapCompact: {
    height: 110,
  },
  imageFallback: { backgroundColor: Colors.skyBlue },
  durationChip: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.overlay,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  chipText: { fontWeight: '600' },
  badge: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
  },
  body: {
    padding: Spacing.md,
    gap: Spacing.xxs,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.xs,
    marginTop: 2,
  },
});
