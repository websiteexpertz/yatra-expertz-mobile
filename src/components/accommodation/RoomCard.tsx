import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { formatINR } from '@/components/accommodation/PropertyCard';
import type { PropertyRoom } from '@/types/accommodation';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type RoomCardProps = {
  room: PropertyRoom;
  /** Nights for the estimate label (display only — server quote is truth). */
  nights?: number;
  selectedCount?: number;
  onIncrement?: () => void;
  onDecrement?: () => void;
  /** Max selectable units (availability-capped). */
  maxSelectable?: number;
};

/** Room category card — verified fields only. */
export function RoomCard({ room, nights, selectedCount = 0, onIncrement, onDecrement, maxSelectable }: RoomCardProps) {
  const image = room.images.find((i) => typeof i === 'string') ?? room.images[0];
  const canIncrement = onIncrement && (maxSelectable === undefined || selectedCount < maxSelectable);
  const canDecrement = onDecrement && selectedCount > 0;
  const facts: string[] = [];
  if (room.bedType) facts.push(room.bedType);
  if (room.maxGuests) facts.push(`Max ${room.maxGuests} guests`);
  if (room.size) facts.push(`${room.size} sq.ft`);
  if (room.roomView) facts.push(room.roomView);
  if (room.mealPlan) facts.push(room.mealPlan);

  return (
    <View style={styles.card}>
      {image ? (
        <Image
          source={typeof image === 'string' ? { uri: image } : image}
          style={styles.image}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <View style={[styles.image, styles.imageFallback]}>
          <AppIcon name="hotels" size={22} color={Colors.textMuted} />
        </View>
      )}
      <View style={styles.body}>
        <AppText variant="cardTitle" numberOfLines={1}>{room.name}</AppText>
        {facts.length > 0 ? (
          <AppText variant="caption" color="textSecondary" numberOfLines={2}>
            {facts.join(' · ')}
          </AppText>
        ) : null}
        {room.amenities.length > 0 ? (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {room.amenities.slice(0, 4).join(' · ')}
          </AppText>
        ) : null}
        <View style={styles.priceRow}>
          <AppText variant="body" style={styles.price}>{formatINR(room.price)}</AppText>
          <AppText variant="caption" color="textSecondary"> / night</AppText>
          {nights && nights > 0 && room.price > 0 ? (
            <AppText variant="caption" color="textMuted" style={styles.estimate}>
              ≈ {formatINR(room.price * nights)} for {nights} night{nights === 1 ? '' : 's'} (estimate)
            </AppText>
          ) : null}
        </View>
        {onIncrement ? (
          <View style={styles.stepper}>
            <Pressable
              onPress={onDecrement}
              disabled={!canDecrement}
              accessibilityRole="button"
              accessibilityLabel={`Decrease ${room.name} rooms`}
              style={[styles.stepBtn, !canDecrement && styles.stepBtnDisabled]}>
              <AppIcon name="minus" size={15} color={!canDecrement ? Colors.textMuted : Colors.primary} />
            </Pressable>
            <AppText variant="body" style={styles.stepValue}>{selectedCount}</AppText>
            <Pressable
              onPress={onIncrement}
              disabled={!canIncrement}
              accessibilityRole="button"
              accessibilityLabel={`Increase ${room.name} rooms`}
              style={[styles.stepBtn, !canIncrement && styles.stepBtnDisabled]}>
              <AppIcon name="plus" size={15} color={!canIncrement ? Colors.textMuted : Colors.primary} />
            </Pressable>
            {typeof room.availability === 'number' ? (
              <AppText variant="caption" color="textMuted" style={styles.avail}>
                {room.availability} available
              </AppText>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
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
  image: { width: '100%', height: 140, backgroundColor: Colors.primaryLight },
  imageFallback: { alignItems: 'center', justifyContent: 'center' },
  body: { padding: Spacing.md, gap: Spacing.xs },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' },
  price: { fontWeight: '700', color: Colors.primary },
  estimate: { width: '100%', marginTop: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.xs },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
  },
  stepBtnDisabled: { opacity: 0.4 },
  stepValue: { minWidth: 20, textAlign: 'center', fontWeight: '700' },
  avail: { marginLeft: 'auto' },
});
