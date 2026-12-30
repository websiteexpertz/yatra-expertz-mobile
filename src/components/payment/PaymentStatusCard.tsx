import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';
import type { PaymentState } from '@/types/payment';
import { paymentStateLabel } from '@/utils/paymentStatus';

type Props = {
  state: PaymentState;
  title?: string;
  message?: string;
  reference?: string | null;
};

const STATE_STYLE: Record<PaymentState, { icon: Parameters<typeof AppIcon>[0]['name']; color: string; bg: string }> = {
  not_initiated: { icon: 'card', color: Colors.textSecondary, bg: Colors.primaryLight },
  order_created: { icon: 'card', color: Colors.info, bg: Colors.infoBackground },
  processing: { icon: 'clock', color: Colors.info, bg: Colors.infoBackground },
  pending_verification: { icon: 'clock', color: Colors.warning, bg: Colors.warningBackground },
  paid: { icon: 'checkCircle', color: Colors.success, bg: Colors.successBackground },
  failed: { icon: 'close', color: Colors.error, bg: Colors.errorBackground },
  cancelled: { icon: 'close', color: Colors.textSecondary, bg: Colors.primaryLight },
  expired: { icon: 'clock', color: Colors.warning, bg: Colors.warningBackground },
  reconciliation_required: { icon: 'warning', color: Colors.warning, bg: Colors.warningBackground },
  unavailable: { icon: 'wifiOff', color: Colors.textSecondary, bg: Colors.primaryLight },
};

/** Status card for processing/result screens — honest states only. */
export function PaymentStatusCard({ state, title, message, reference }: Props) {
  const style = STATE_STYLE[state] ?? STATE_STYLE.unavailable;
  return (
    <View style={[styles.card, { backgroundColor: style.bg }]}>
      <AppIcon name={style.icon} size={28} color={style.color} />
      <AppText variant="cardTitle" style={styles.title}>{title ?? paymentStateLabel(state)}</AppText>
      {message ? <AppText variant="bodySecondary" color="textSecondary" style={styles.message}>{message}</AppText> : null}
      {reference ? <AppText variant="caption" color="textMuted">Ref: {reference}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: { textAlign: 'center' },
  message: { textAlign: 'center' },
});
