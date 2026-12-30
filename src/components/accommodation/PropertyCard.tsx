import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import type { PropertySummary } from '@/types/accommodation';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type PropertyCardProps = {
  property: PropertySummary;
  onPress: (property: PropertySummary) => void;
};

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export function formatINR(value: number): string {
  return inr.format(Math.max(0, Math.round(value)));
}

const KIND_LABEL: Record<PropertySummary['kind'], string> = {
  hotel: 'Hotel',
  homestay: 'Homestay',
  luxury: 'Luxury',
};

/** Listing card — only verified fields; no invented ratings/discounts. */
export function PropertyCard({ property, onPress }: PropertyCardProps) {
  const amenitiesPreview = property.amenities.slice(0, 3);
  return (
    <Pressable
      onPress={() => onPress(property)}
      accessibilityRole="button"
      accessibilityLabel={`${KIND_LABEL[property.kind]}: ${property.name}, ${property.location}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.imageWrap}>
        {property.image ? (
          <Image source={property.image} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.imageFallback]}>
            <AppIcon name="hotels" size={28} color={Colors.textMuted} />
          </View>
        )}
        <View style={styles.kindChip}>
          <AppText variant="caption" color="primary" style={styles.kindChipText}>
            {KIND_LABEL[property.kind]}
          </AppText>
        </View>
        {property.rating !== undefined && property.rating > 0 ? (
          <View style={styles.ratingChip}>
            <AppIcon name="star" size={11} color={Colors.warning} />
            <AppText variant="caption" style={styles.ratingText}>
              {property.rating.toFixed(1)}
              {property.reviews ? ` (${property.reviews})` : ''}
            </AppText>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <AppText variant="cardTitle" numberOfLines={1}>
          {property.name}
        </AppText>
        <View style={styles.locationRow}>
          <AppIcon name="location" size={13} color={Colors.textMuted} />
          <AppText variant="caption" color="textSecondary" numberOfLines={1} style={styles.locationText}>
            {property.location || 'India'}
          </AppText>
        </View>
        {amenitiesPreview.length > 0 ? (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {amenitiesPreview.join(' · ')}
            {property.amenities.length > amenitiesPreview.length ? '…' : ''}
          </AppText>
        ) : null}
        <View style={styles.priceRow}>
          {property.price > 0 ? (
            <>
              <AppText variant="body" style={styles.priceValue}>
                {formatINR(property.price)}
              </AppText>
              <AppText variant="caption" color="textSecondary"> / night</AppText>
            </>
          ) : (
            <AppText variant="caption" color="textSecondary">Price on request</AppText>
          )}
          <AppText variant="buttonSmall" color="primary" style={styles.viewDetails}>
            View details
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.85 },
  imageWrap: { height: 160, backgroundColor: Colors.primaryLight },
  imageFallback: { alignItems: 'center', justifyContent: 'center' },
  kindChip: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  kindChipText: { fontWeight: '600' },
  ratingChip: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  ratingText: { fontWeight: '600', color: Colors.textPrimary },
  body: { padding: Spacing.md, gap: Spacing.xs },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xxs },
  locationText: { flex: 1 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: Spacing.xxs },
  priceValue: { fontWeight: '700', color: Colors.primary },
  viewDetails: { marginLeft: 'auto' },
});
