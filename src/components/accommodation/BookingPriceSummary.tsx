import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { formatINR } from '@/components/accommodation/PropertyCard';
import type { BookingQuote } from '@/types/booking';
import { formatDisplayDate, formatNightCount } from '@/utils/dates';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type BookingPriceSummaryProps = {
  /** Server-authoritative quote — the ONLY source of payable amounts. */
  quote?: BookingQuote | null;
  /** Client-side estimate shown only while no quote exists yet. */
  estimateTotal?: number;
  estimateLabel?: string;
};

function Row({ label, value, bold, muted }: { label: string; value: string; bold?: boolean; muted?: boolean }) {
  return (
    <View style={styles.row}>
      <AppText variant="bodySecondary" color={muted ? 'textMuted' : 'textSecondary'} style={styles.rowLabel}>
        {label}
      </AppText>
      <AppText variant={bold ? 'body' : 'bodySecondary'} style={bold ? styles.rowBold : undefined}>
        {value}
      </AppText>
    </View>
  );
}

/**
 * Price breakdown. When a server quote exists every line comes from it;
 * otherwise an explicitly-labelled client estimate is shown.
 */
export function BookingPriceSummary({ quote, estimateTotal, estimateLabel }: BookingPriceSummaryProps) {
  if (!quote) {
    if (!estimateTotal || estimateTotal <= 0) return null;
    return (
      <View style={styles.card}>
        <AppText variant="cardTitle">Estimated total</AppText>
        <Row label={estimateLabel ?? 'Estimated stay total'} value={formatINR(estimateTotal)} bold />
        <AppText variant="caption" color="textMuted" style={styles.note}>
          Estimate only — the final amount is confirmed by the server at review.
        </AppText>
      </View>
    );
  }

  const p = quote.pricing;
  const nights = quote.selection.nights;
  return (
    <View style={styles.card}>
      <AppText variant="cardTitle">Price details</AppText>
      <Row
        label={`${formatINR(p.nightlyRate)} × ${p.roomCount} room${p.roomCount === 1 ? '' : 's'} × ${formatNightCount(nights)}`}
        value={formatINR(p.accommodation)}
      />
      {p.discount > 0 ? <Row label="Discount" value={`− ${formatINR(p.discount)}`} /> : null}
      {p.roomCharges && p.roomCharges.length > 1
        ? p.roomCharges.map((c) => (
            <Row
              key={c.roomId}
              label={`${c.name} × ${c.roomCount} × ${formatNightCount(c.nights)}`}
              value={formatINR(c.amount)}
              muted
            />
          ))
        : null}
      <Row label="Taxes & charges" value={formatINR(p.taxes + p.otherCharges + p.additionalCharges)} />
      <View style={styles.divider} />
      <Row label="Total" value={formatINR(p.total)} bold />
      <AppText variant="caption" color="textMuted" style={styles.note}>
        Server-confirmed total{p.currency ? ` (${p.currency})` : ''}. Payment is not enabled in this version.
      </AppText>
    </View>
  );
}

export type StaySummaryCardProps = {
  quote?: BookingQuote | null;
  propertyName?: string;
  location?: string;
  checkIn?: string;
  checkOut?: string;
  nights?: number;
  roomSummary?: string;
  guestSummary?: string;
};

/** Property + stay summary used on guests/review screens. */
export function StaySummaryCard({ quote, propertyName, location, checkIn, checkOut, nights, roomSummary, guestSummary }: StaySummaryCardProps) {
  const name = quote?.property.name ?? propertyName;
  const loc = quote?.property.location ?? quote?.property.address ?? location;
  const ci = quote?.selection.checkIn ?? checkIn;
  const co = quote?.selection.checkOut ?? checkOut;
  const n = quote?.selection.nights ?? nights;
  return (
    <View style={styles.card}>
      <AppText variant="cardTitle" numberOfLines={1}>{name ?? 'Property'}</AppText>
      {loc ? <AppText variant="caption" color="textSecondary">{loc}</AppText> : null}
      {ci && co ? (
        <AppText variant="bodySecondary">
          {formatDisplayDate(ci)} → {formatDisplayDate(co)}
          {n ? ` · ${formatNightCount(n)}` : ''}
        </AppText>
      ) : null}
      {roomSummary ? <AppText variant="bodySecondary">{roomSummary}</AppText> : null}
      {guestSummary ? <AppText variant="bodySecondary">{guestSummary}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.md },
  rowLabel: { flex: 1 },
  rowBold: { fontWeight: '700' },
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: Spacing.xs },
  note: { marginTop: Spacing.xs },
});
