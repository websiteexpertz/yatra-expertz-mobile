import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { AppCard } from '@/components/ui/AppCard';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Spacing } from '@/constants/theme';

export function HomeSupportCard() {
  return (
    <AppCard padding="md" onPress={() => router.push('/support')} accessibilityLabel="Get help planning your trip">
      <AppIcon name="support" size={26} color={Colors.primary} />
      <AppText variant="cardTitle" style={styles.title}>
        Need help planning your trip?
      </AppText>
      <AppText variant="bodySecondary" color="textSecondary">
        We are here to help.
      </AppText>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  title: {
    marginTop: Spacing.sm,
  },
});
