import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type ErrorStateProps = {
  title?: string;
  message?: string;
  onRetry?: () => void;
};

export function ErrorState({
  title = 'Something went wrong',
  message = 'We could not load this content. Please check your connection and try again.',
  onRetry,
}: ErrorStateProps) {
  return (
    <View style={styles.container} accessibilityRole="alert" accessibilityLabel={`${title}. ${message}`}>
      <View style={[styles.iconWrap, { backgroundColor: Colors.errorBackground }]}>
        <AppIcon name="wifiOff" size={30} color={Colors.error} />
      </View>
      <AppText variant="cardTitle" align="center">
        {title}
      </AppText>
      <AppText variant="bodySecondary" color="textSecondary" align="center">
        {message}
      </AppText>
      {onRetry ? (
        <AppButton title="Retry" variant="primary" size="small" leadingIcon="refresh" onPress={onRetry} style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.huge,
    paddingHorizontal: Spacing.xl,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  action: {
    marginTop: Spacing.md,
  },
});
