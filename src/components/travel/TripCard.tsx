import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { StatusBadge, type BookingStatus } from '@/components/ui/StatusBadge';
import { Colors, Radius, Spacing } from '@/constants/theme';
import type { IconName } from '@/constants/icons';

export type TripCardProps = {
  serviceType: string;
  serviceIcon?: IconName;
  title: string;
  destination: string;
  dateRange?: string;
  status?: BookingStatus;
  statusLabel?: string;
  image?: number | string;
  onPress?: () => void;
};

export function TripCard({
  serviceType,
  serviceIcon = 'ticket',
  title,
  destination,
  dateRange,
  status,
  statusLabel,
  image,
  onPress,
}: TripCardProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${serviceType} booking to ${destination}, ${title}. Status: ${statusLabel ?? status ?? 'unknown'}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.thumb}>
        {image ? (
          <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.thumbFallback]}>
            <AppIcon name={serviceIcon} size={26} color={Colors.primary} />
          </View>
        )}
        <View style={styles.serviceChip}>
          <AppText variant="caption" color="primary" style={styles.serviceChipText} numberOfLines={1}>
            {serviceType}
          </AppText>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <View style={styles.titleWrap}>
            <AppText variant="cardTitle" numberOfLines={1}>
              {title}
            </AppText>
            <AppText variant="bodySecondary" color="textSecondary" numberOfLines={1}>
              {destination}
            </AppText>
          </View>
          {onPress ? <AppIcon name="chevronRight" size={18} color={Colors.textMuted} /> : null}
        </View>

        <View style={styles.metaRow}>
          {dateRange ? (
            <View style={styles.metaItem}>
              <AppIcon name="calendar" size={14} color={Colors.textMuted} />
              <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                {dateRange}
              </AppText>
            </View>
          ) : null}
          {status ? <StatusBadge status={status} label={statusLabel} /> : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.85,
  },
  thumb: {
    width: 96,
    aspectRatio: 0.8,
    alignSelf: 'stretch',
    backgroundColor: Colors.primaryLight,
  },
  thumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryLight,
  },
  serviceChip: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  serviceChipText: {
    fontWeight: '600',
  },
  body: {
    flex: 1,
    padding: Spacing.md,
    gap: Spacing.sm,
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  titleWrap: {
    flex: 1,
    gap: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xxs,
    flexShrink: 1,
  },
});
