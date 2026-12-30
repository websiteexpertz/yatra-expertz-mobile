import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatINR } from '@/utils/paymentStatus';

type Props = {
  title: string;
  amount: number | null | undefined;
  lines?: { label: string; value: string }[];
};

/** Compact payment summary strip used above checkout actions. */
export function PaymentSummary({ title, amount, lines }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <AppIcon name="shield" size={16} color={Colors.primary} />
        <AppText variant="bodySecondary" color="textSecondary" style={styles.title}>{title}</AppText>
      </View>
      <AppText variant="sectionHeading" color="primary">{formatINR(amount)}</AppText>
      {lines?.map((l) => (
        <View key={l.label} style={styles.row}>
          <AppText variant="caption" color="textMuted">{l.label}</AppText>
          <AppText variant="caption">{l.value}</AppText>
        </View>
      ))}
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
    alignItems: 'flex-start',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, alignSelf: 'stretch', justifyContent: 'space-between' },
  title: { flex: 1 },
});
