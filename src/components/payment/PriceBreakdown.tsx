import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatINR } from '@/utils/paymentStatus';

export type PriceLine = {
  label: string;
  amount: number | null | undefined;
  /** e.g. "Tax (12%)" — shown muted after the label. */
  hint?: string;
};

type Props = {
  lines: PriceLine[];
  totalLabel?: string;
  totalAmount: number | null | undefined;
  /** Optional footnote (e.g. balance due at property). */
  footnote?: string;
};

/** Server-authoritative price breakdown card — display only, never computes. */
export function PriceBreakdown({ lines, totalLabel = 'Total payable', totalAmount, footnote }: Props) {
  return (
    <View style={styles.card}>
      {lines.map((line, i) => (
        <View key={`${line.label}-${i}`} style={styles.row}>
          <AppText variant="bodySecondary" color="textSecondary" style={styles.label}>
            {line.label}
            {line.hint ? ` (${line.hint})` : ''}
          </AppText>
          <AppText variant="bodySecondary">{formatINR(line.amount)}</AppText>
        </View>
      ))}
      <View style={styles.divider} />
      <View style={styles.row}>
        <AppText variant="cardTitle" style={styles.totalLabel}>{totalLabel}</AppText>
        <AppText variant="cardTitle" color="primary">{formatINR(totalAmount)}</AppText>
      </View>
      {footnote ? (
        <AppText variant="caption" color="textMuted" style={styles.footnote}>{footnote}</AppText>
      ) : null}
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
    gap: Spacing.sm,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { flex: 1, marginRight: Spacing.sm },
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: Spacing.xs },
  totalLabel: { flex: 1 },
  footnote: { marginTop: Spacing.xs },
});
