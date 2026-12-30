import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';
import type { IconName } from '@/constants/icons';
import type { TripDisplayStatus } from '@/types/trips';
import { tripStatusLabel } from '@/utils/tripStatus';

const STATUS_STYLE: Record<TripDisplayStatus, { color: string; bg: string; icon: IconName }> = {
  confirmed: { color: Colors.success, bg: Colors.successBackground, icon: 'checkCircle' },
  completed: { color: Colors.info, bg: Colors.infoBackground, icon: 'checkCircle' },
  pending: { color: Colors.warning, bg: Colors.warningBackground, icon: 'clock' },
  'enquiry-submitted': { color: Colors.primary, bg: Colors.primaryLight, icon: 'ticket' },
  'awaiting-response': { color: Colors.warning, bg: Colors.warningBackground, icon: 'clock' },
  'payment-pending': { color: Colors.warning, bg: Colors.warningBackground, icon: 'card' },
  'refund-pending': { color: Colors.info, bg: Colors.infoBackground, icon: 'refresh' },
  refunded: { color: Colors.info, bg: Colors.infoBackground, icon: 'receipt' },
  failed: { color: Colors.error, bg: Colors.errorBackground, icon: 'error' },
  cancelled: { color: Colors.textSecondary, bg: Colors.surfaceMuted, icon: 'close' },
  unknown: { color: Colors.textSecondary, bg: Colors.surfaceMuted, icon: 'info' },
};

export function TripStatusBadge({ status }: { status: TripDisplayStatus }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.unknown;
  return (
    <View style={[styles.badge, { backgroundColor: s.bg }]} accessibilityLabel={`Status: ${tripStatusLabel(status)}`}>
      <AppIcon name={s.icon} size={12} color={s.color} />
      <AppText variant="caption" style={{ color: s.color, fontWeight: '600' }}>
        {tripStatusLabel(status)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
});
