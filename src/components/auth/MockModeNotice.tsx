import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { StyleSheet, View } from 'react-native';

/**
 * Visible development-only notice shown on auth screens while the
 * dev mock session is active. Never rendered in release builds because
 * mockAuth itself requires __DEV__.
 */
export function MockModeNotice() {
  return (
    <View style={styles.notice} accessibilityLiveRegion="polite">
      <AppIcon name="info" size={16} color={Colors.warning} />
      <AppText variant="caption" color="textSecondary" style={styles.text}>
        Development mock mode — credentials are not verified and no real account is created.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.warningBackground,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  text: {
    flex: 1,
  },
});
