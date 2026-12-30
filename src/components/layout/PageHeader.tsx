import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { IconButton } from '@/components/ui/IconButton';
import { AppText } from '@/components/ui/AppText';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { Spacing } from '@/constants/theme';

export type PageHeaderProps = {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  showLogo?: boolean;
  showNotifications?: boolean;
  rightAction?: React.ReactNode;
};

export function PageHeader({
  title,
  subtitle,
  showBack = false,
  showLogo = false,
  showNotifications = true,
  rightAction,
}: PageHeaderProps) {
  return (
    <View style={styles.row}>
      {showBack ? (
        <IconButton icon="back" accessibilityLabel="Go back" onPress={() => router.back()} />
      ) : showLogo ? (
        <BrandLogo width={120} height={36} accessibilityLabel="Yatra Expertz" />
      ) : (
        <View style={styles.spacer} />
      )}

      <View style={styles.center}>
        <AppText variant="pageTitle" align="center" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="bodySecondary" color="textSecondary" align="center" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>

      {rightAction ??
        (showNotifications ? (
          <IconButton icon="bell" accessibilityLabel="Notifications" variant="surface" />
        ) : (
          <View style={styles.spacer} />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  center: {
    flex: 1,
    alignItems: 'center',
  },
  spacer: {
    width: 40,
  },
});
