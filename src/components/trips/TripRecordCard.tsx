import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import type { IconName } from '@/constants/icons';
import { Colors, Radius, Spacing } from '@/constants/theme';
import type { TripRecord, TripService } from '@/types/trips';
import { TripStatusBadge } from '@/components/trips/TripStatusBadge';

const SERVICE_ICON: Record<TripService, IconName> = {
  hotel: 'hotels',
  homestay: 'homestays',
  luxury: 'hotels',
  package: 'packages',
  cab: 'cabs',
  flight: 'flights',
  bus: 'buses',
  'property-enquiry': 'homestays',
  service: 'more',
};

const SERVICE_LABEL: Record<TripService, string> = {
  hotel: 'Hotel',
  homestay: 'Homestay',
  luxury: 'Luxury stay',
  package: 'Package',
  cab: 'Cab',
  flight: 'Flight',
  bus: 'Bus',
  'property-enquiry': 'Property enquiry',
  service: 'Service',
};

export const KIND_LABEL: Record<TripRecord['kind'], string> = {
  booking: 'Booking',
  request: 'Request',
  enquiry: 'Enquiry',
};

function formatAmount(amount?: number, currency?: string): string | undefined {
  if (amount === undefined || amount <= 0) return undefined;
  const cur = currency || 'INR';
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${cur} ${amount.toLocaleString('en-IN')}`;
  }
}

export function formatTripDate(record: TripRecord): string {
  const raw = record.journeyDate ?? record.createdAt;
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function TripRecordCard({ record, onPress }: { record: TripRecord; onPress?: () => void }) {
  const price = formatAmount(record.amount, record.currency);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${KIND_LABEL[record.kind]}: ${record.title}. ${SERVICE_LABEL[record.service]}. Status: ${record.displayStatus}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.thumb}>
        {record.image ? (
          <Image source={{ uri: record.image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.thumbFallback]}>
            <AppIcon name={SERVICE_ICON[record.service] ?? 'ticket'} size={22} color={Colors.primary} />
          </View>
        )}
        <View style={styles.serviceChip}>
          <AppText variant="caption" color="primary" style={styles.serviceChipText} numberOfLines={1}>
            {KIND_LABEL[record.kind]} · {SERVICE_LABEL[record.service]}
          </AppText>
        </View>
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <View style={styles.titleWrap}>
            <AppText variant="cardTitle" numberOfLines={1}>
              {record.title}
            </AppText>
            {record.subtitle ? (
              <AppText variant="bodySecondary" color="textSecondary" numberOfLines={1}>
                {record.subtitle}
              </AppText>
            ) : null}
          </View>
          <TripStatusBadge status={record.displayStatus} />
        </View>
        <View style={styles.metaRow}>
          <AppIcon name="calendar" size={13} color={Colors.textMuted} />
          <AppText variant="caption" color="textMuted" numberOfLines={1} style={styles.metaText}>
            {record.journeySummary ?? formatTripDate(record)}
            {record.reference ? ` · Ref ${record.reference}` : ''}
          </AppText>
          {price ? (
            <AppText variant="bodySecondary" color="textPrimary" style={styles.price}>
              {price}
            </AppText>
          ) : null}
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
  pressed: { opacity: 0.85 },
  thumb: {
    width: 88,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  serviceChip: {
    position: 'absolute',
    left: Spacing.xs,
    right: Spacing.xs,
    bottom: Spacing.xs,
    backgroundColor: Colors.surface,
    borderRadius: Radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 2,
    alignItems: 'center',
  },
  serviceChipText: { fontWeight: '600', fontSize: 10 },
  body: { flex: 1, padding: Spacing.md, gap: Spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  titleWrap: { flex: 1, gap: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { flex: 1 },
  price: { fontWeight: '600' },
});
