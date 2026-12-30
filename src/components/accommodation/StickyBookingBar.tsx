import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { Colors, Spacing } from '@/constants/theme';

export type StickyBookingBarProps = {
  /** Primary CTA label, e.g. "Select rooms" / "Continue to guests". */
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** Optional secondary price/context line shown above the button. */
  contextLabel?: string;
};

/** Fixed bottom booking action bar with safe-area padding. */
export function StickyBookingBar({ label, onPress, disabled, loading, contextLabel }: StickyBookingBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, Spacing.sm) + Spacing.xs }]}>
      {contextLabel ? (
        <AppText variant="caption" color="textSecondary" align="center" numberOfLines={1}>
          {contextLabel}
        </AppText>
      ) : null}
      <AppButton title={label} onPress={onPress} disabled={disabled} loading={loading} fullWidth />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    gap: Spacing.xs,
  },
});
