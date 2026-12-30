import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';
import type { IconName } from '@/constants/icons';

export type BookingStatus = 'confirmed' | 'pending' | 'failed' | 'cancelled' | 'completed' | 'info';

const statusConfig: Record<BookingStatus, { label: string; color: string; bg: string; icon: IconName }> = {
  confirmed: { label: 'Confirmed', color: Colors.success, bg: Colors.successBackground, icon: 'checkCircle' },
  pending: { label: 'Pending', color: Colors.warning, bg: Colors.warningBackground, icon: 'clock' },
  failed: { label: 'Failed', color: Colors.error, bg: Colors.errorBackground, icon: 'error' },
  cancelled: { label: 'Cancelled', color: Colors.textSecondary, bg: Colors.surfaceMuted, icon: 'close' },
  completed: { label: 'Completed', color: Colors.info, bg: Colors.infoBackground, icon: 'checkCircle' },
  info: { label: 'Info', color: Colors.primary, bg: Colors.primaryLight, icon: 'info' },
};

export type StatusBadgeProps = {
  status: BookingStatus;
  label?: string;
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const config = statusConfig[status];
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={`Status: ${label ?? config.label}`}
      style={[styles.badge, { backgroundColor: config.bg }]}>
      <AppIcon name={config.icon} size={13} color={config.color} />
      <AppText variant="caption" style={[styles.text, { color: config.color }]}>
        {label ?? config.label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xxs,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  text: {
    fontWeight: '600',
  },
});
