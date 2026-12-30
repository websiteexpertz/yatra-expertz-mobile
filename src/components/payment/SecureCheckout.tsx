import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatINR } from '@/utils/paymentStatus';

type Props = {
  amount: number | null | undefined;
  simulation: boolean;
  busy: boolean;
  onPay: () => void;
  onSimulate?: (result: 'paid' | 'failed' | 'pending') => void;
  unavailableReason?: string | null;
};

/**
 * Secure-checkout panel. Real orders launch the Cashfree SDK; simulated
 * (DEV_*) orders show an explicitly-labelled sandbox simulation — never
 * presented as a real Cashfree payment.
 */
export function SecureCheckout({ amount, simulation, busy, onPay, onSimulate, unavailableReason }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <AppIcon name="shield" size={18} color={Colors.primary} />
        <AppText variant="cardTitle" style={styles.headerText}>
          {simulation ? 'Sandbox simulation checkout' : 'Secure checkout'}
        </AppText>
      </View>
      <AppText variant="bodySecondary" color="textSecondary">
        {simulation
          ? 'No real payment is processed. Choose a simulated outcome to test the booking flow.'
          : `Pay ${formatINR(amount)} via Cashfree. UPI, cards and net banking are handled by Cashfree — we never see your payment credentials.`}
      </AppText>
      {unavailableReason ? (
        <AppText variant="caption" color="warning">{unavailableReason}</AppText>
      ) : null}
      {simulation && onSimulate ? (
        <View style={styles.simRow}>
          <AppButton title="Simulate success" size="small" loading={busy} onPress={() => onSimulate('paid')} />
          <AppButton title="Simulate failure" size="small" variant="outline" disabled={busy} onPress={() => onSimulate('failed')} />
          <AppButton title="Simulate pending" size="small" variant="outline" disabled={busy} onPress={() => onSimulate('pending')} />
        </View>
      ) : (
        <AppButton title={`Pay ${formatINR(amount)}`} fullWidth loading={busy} onPress={onPay} />
      )}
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
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  headerText: { flex: 1 },
  simRow: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' },
});
