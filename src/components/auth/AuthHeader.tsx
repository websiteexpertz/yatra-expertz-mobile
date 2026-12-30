import { StyleSheet, View } from 'react-native';

import { BrandLogo } from '@/components/branding/BrandLogo';
import { AppText } from '@/components/ui/AppText';
import { Spacing } from '@/constants/theme';

export type AuthHeaderProps = {
  title: string;
  subtitle?: string;
};

/** Shared auth screen header — official logo, heading, subtitle. */
export function AuthHeader({ title, subtitle }: AuthHeaderProps) {
  return (
    <View style={styles.wrap}>
      <BrandLogo width={140} height={42} accessibilityLabel="Yatra Expertz" />
      <View style={styles.textWrap}>
        <AppText variant="pageTitle">{title}</AppText>
        {subtitle ? (
          <AppText variant="bodySecondary" color="textSecondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: Spacing.lg,
    paddingTop: Spacing.xl,
  },
  textWrap: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
});
