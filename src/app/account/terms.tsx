import { Linking, StyleSheet } from 'react-native';

import { AppCard } from '@/components/ui/AppCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { TERMS_URL, SUPPORT_CONTACT } from '@/constants/profile';
import { Spacing } from '@/constants/theme';

/**
 * Terms & Conditions — the official website currently publishes a
 * placeholder page for terms (no approved full text exists yet). Rather
 * than inventing legal terms in-app, this screen states that honestly and
 * links to the official page for the current published version.
 */
export default function TermsScreen() {
  return (
    <ScreenContainer scroll>
      <PageHeader title="Terms and Conditions" subtitle="The terms that govern your use" showBack />
      <AppCard padding="lg" style={styles.card}>
        <AppText variant="cardTitle">Terms and Conditions</AppText>
        <AppText variant="bodySecondary" color="textSecondary">
          The full Terms and Conditions for Yatra Expertz are published on our website. Please
          review the official version before booking or using our services.
        </AppText>
        <AppText variant="bodySecondary" color="textSecondary">
          If you have questions about our terms, contact {SUPPORT_CONTACT.email}.
        </AppText>
        <AppButton
          title="View Official Terms"
          variant="outline"
          onPress={() => void Linking.openURL(TERMS_URL).catch(() => undefined)}
          style={styles.button}
        />
      </AppCard>
      <AppCard padding="lg" style={styles.card}>
        <AppText variant="caption" color="textMuted">
          Note: the in-app copy of the full terms is pending publication of the approved official
          text — we do not display unverified legal content.
        </AppText>
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  button: {
    marginTop: Spacing.sm,
    alignSelf: 'flex-start',
  },
});
