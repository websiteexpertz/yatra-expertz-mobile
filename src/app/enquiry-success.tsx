import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { InfoBanner } from '@/components/transport/SegmentedChoice';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Colors, Radius, Spacing } from '@/constants/theme';

const KIND_LABEL: Record<string, string> = {
  flight: 'Flight enquiry',
  bus: 'Bus enquiry',
  package: 'Package enquiry',
};

/** Post-submission confirmation for flight/bus enquiries (pending record). */
export default function EnquirySuccessScreen() {
  const params = useLocalSearchParams<{ kind?: string; id?: string }>();
  const kind = typeof params.kind === 'string' ? params.kind : '';
  const id = typeof params.id === 'string' ? params.id : '';

  return (
    <ScreenContainer scroll>
      <PageHeader title="Enquiry received" showBack={false} />
      <View style={styles.body}>
        <View style={styles.iconWrap}>
          <AppIcon name="checkCircle" size={44} color={Colors.primary} />
        </View>
        <AppText variant="sectionHeading" align="center">
          {KIND_LABEL[kind] ?? 'Enquiry'} submitted
        </AppText>
        <AppCard style={styles.card}>
          <AppText variant="bodySecondary" color="textSecondary">
            Reference
          </AppText>
          <AppText variant="cardTitle" selectable>
            {id || '—'}
          </AppText>
          <InfoBanner
            icon="clock"
            title="Pending — no payment collected"
            message="Our travel team will review your requirements and contact you with verified options and fares. This is an enquiry, not a confirmed booking."
          />
        </AppCard>
        <AppButton title="Back to Home" onPress={() => router.replace('/')} fullWidth />
        <AppButton title="View trips" variant="outline" onPress={() => router.push('/trips' as never)} fullWidth />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  body: { padding: Spacing.lg, gap: Spacing.lg, alignItems: 'center', paddingBottom: Spacing.huge },
  iconWrap: {
    width: 88,
    height: 88,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xl,
  },
  card: { width: '100%', gap: Spacing.sm },
});
