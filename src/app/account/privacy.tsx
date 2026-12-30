import { Linking, StyleSheet, View } from 'react-native';

import { AppCard } from '@/components/ui/AppCard';
import { AppText } from '@/components/ui/AppText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { PRIVACY_POLICY_URL, SUPPORT_CONTACT } from '@/constants/profile';
import { Colors, Spacing } from '@/constants/theme';

type Section = { heading: string; body: string[] };

/**
 * Privacy Policy — content mirrors the official page at
 * yatraexpertz.com/privacy-policy. Kept in sync manually; the in-app copy
 * exists so travellers can read it without leaving the app.
 */
const SECTIONS: Section[] = [
  {
    heading: '1. Introduction',
    body: [
      'YatraExpertz ("we," "us," "our," or "Company") respects the privacy of our users ("user" or "you"). This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our website and use the Yatra Expertz app.',
    ],
  },
  {
    heading: '2. Information We Collect',
    body: [
      'Personal Data: email, name, phone number, and other information you provide when booking or creating an account.',
      'Device Data: browser/app type, IP address, and device identifiers.',
      'Usage Data: pages and features visited, time spent, and actions taken.',
      'Analytics Data: collected through Google Analytics 4 with your consent.',
    ],
  },
  {
    heading: '3. Use of Your Information',
    body: [
      'Process your bookings and transactions.',
      'Send you promotional communications (with your consent).',
      'Improve our website, app and services.',
      'Monitor and analyze trends and usage.',
      'Detect and prevent fraudulent transactions.',
    ],
  },
  {
    heading: '4. Cookie Policy',
    body: [
      'Our website uses cookies and similar tracking technologies: Essential Cookies (required for basic functionality), Analytics Cookies (Google Analytics 4), Functional Cookies (remember preferences) and Marketing Cookies (targeted advertising, with consent).',
    ],
  },
  {
    heading: '5. Google Analytics 4',
    body: [
      'We use Google Analytics 4 to analyze how you use our website. Google Analytics collects information such as how often you visit, what pages you visit, and what other sites you used prior to coming to this site. We use this information only to improve our site.',
    ],
  },
  {
    heading: '6. Google Consent Mode',
    body: [
      'We implement Google Consent Mode v2 to respect your privacy choices. By using consent signals, we ensure that your preferences are honored across Google\'s products and services.',
    ],
  },
  {
    heading: '7. Your Rights',
    body: [
      'Depending on your location, you may have the following rights: right to access your personal data, right to rectify inaccurate data, right to erase your data, right to restrict processing, and right to withdraw consent at any time.',
    ],
  },
  {
    heading: '8. Account Deletion',
    body: [
      'You can delete your account from Profile → Delete Account. Deleting your account removes your profile, sign-in credentials and session data. Booking, payment and service records may be retained as required for genuine transaction history, financial records and dispute resolution.',
    ],
  },
  {
    heading: '9. Contact Us',
    body: [
      `Questions about this Privacy Policy or our privacy practices? Contact us at ${SUPPORT_CONTACT.email} (${SUPPORT_CONTACT.hours}).`,
    ],
  },
];

export default function PrivacyScreen() {
  const openOfficial = () => void Linking.openURL(PRIVACY_POLICY_URL).catch(() => undefined);

  return (
    <ScreenContainer scroll>
      <PageHeader title="Privacy Policy" subtitle="How we handle your information" showBack />
      <AppCard padding="lg" style={styles.introCard}>
        <AppText variant="cardTitle">Privacy Policy</AppText>
        <AppText variant="bodySecondary" color="textSecondary">
          Last updated on the official website. This in-app copy mirrors the published policy.
        </AppText>
        <AppText variant="bodySecondary" color="primary" onPress={openOfficial} style={styles.link}>
          View official policy online
        </AppText>
      </AppCard>
      {SECTIONS.map((s) => (
        <AppCard key={s.heading} padding="lg" style={styles.card}>
          <AppText variant="cardTitle">{s.heading}</AppText>
          {s.body.map((p, i) => (
            <View key={i} style={styles.bulletRow}>
              <View style={styles.bullet} />
              <AppText variant="bodySecondary" color="textSecondary" style={styles.bulletText}>
                {p}
              </AppText>
            </View>
          ))}
        </AppCard>
      ))}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  introCard: {
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  card: {
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  bulletRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  bullet: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.primary,
    marginTop: 7,
  },
  bulletText: {
    flex: 1,
  },
  link: {
    marginTop: Spacing.xs,
  },
});
