import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { formatINR } from '@/utils/transportForm';
import { offerPropertyRoute } from '@/services/offersApi';
import type { TravelOffer } from '@/types/offers';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type OfferCardProps = {
  offer: TravelOffer;
};

function fmtDate(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Property-scoped offer card. The deal is informational — the CTA routes to
 * the verified property (hotel/homestay detail), never a fake checkout.
 */
export function OfferCard({ offer }: OfferCardProps) {
  const stay = [fmtDate(offer.stayStartDate), fmtDate(offer.stayEndDate)].filter(Boolean).join(' – ');
  const savings = offer.savingsAmount != null && offer.savingsAmount > 0 ? offer.savingsAmount : undefined;
  return (
    <Pressable
      onPress={() => router.push(offerPropertyRoute(offer) as never)}
      accessibilityRole="button"
      accessibilityLabel={`Offer at ${offer.propertyName}: ${offer.title}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.imageWrap}>
        {offer.image ? (
          <Image source={{ uri: offer.image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.imageFallback]} />
        )}
        {offer.badgeText ? (
          <View style={styles.badge}>
            <AppText variant="caption" color="textOnPrimary" style={styles.badgeText}>
              {offer.badgeText}
            </AppText>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <AppText variant="cardTitle" numberOfLines={1}>
          {offer.title}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={1}>
          {[offer.propertyName, offer.location ?? offer.city].filter(Boolean).join(' · ')}
        </AppText>
        {offer.offerHeadline ? (
          <AppText variant="caption" color="primary" numberOfLines={1}>
            {offer.offerHeadline}
          </AppText>
        ) : null}
        {offer.discountType ? (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {offer.discountType}
            {offer.discountValue != null ? ` ${offer.discountValue}` : ''}
            {offer.minimumNights != null ? ` · min ${offer.minimumNights} night${offer.minimumNights > 1 ? 's' : ''}` : ''}
            {offer.applicableDays ? ` · ${offer.applicableDays}` : ''}
          </AppText>
        ) : null}
        {stay ? (
          <View style={styles.metaItem}>
            <AppIcon name="calendar" size={12} color={Colors.textMuted} />
            <AppText variant="caption" color="textSecondary" numberOfLines={1}>
              Stay {stay}
            </AppText>
          </View>
        ) : null}
        <View style={styles.priceRow}>
          {offer.discountedPrice != null ? (
            <AppText variant="buttonSmall" color="primary">
              {formatINR(offer.discountedPrice)}
              {offer.nightlyRoomRate != null ? (
                <AppText variant="caption" color="textMuted"> /night</AppText>
              ) : null}
            </AppText>
          ) : offer.originalPrice != null ? (
            <AppText variant="buttonSmall" color="primary">
              {formatINR(offer.originalPrice)}
            </AppText>
          ) : null}
          {savings ? (
            <AppText variant="caption" color="success">
              Save {formatINR(savings)}
            </AppText>
          ) : null}
        </View>
        <AppText variant="caption" color="textMuted">
          View property →
        </AppText>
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
  pressed: { opacity: 0.88 },
  imageWrap: { height: 120, backgroundColor: Colors.primaryLight },
  imageFallback: { backgroundColor: Colors.skyBlue },
  badge: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  badgeText: { fontWeight: '700' },
  body: { padding: Spacing.md, gap: Spacing.xxs },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.sm, marginTop: 2 },
});
