import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppCard } from '@/components/ui/AppCard';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { MenuRow } from '@/components/travel/MenuRow';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { TRAVEL_SERVICES } from '@/constants/services';
import type { IconName } from '@/constants/icons';
import { Colors, Radius, Spacing } from '@/constants/theme';

/** Verified additional services offered on yatraexpertz.com (enquiry/discovery only). */
const MORE_SERVICES: { id: string; label: string; icon: IconName; description: string }[] = [
  { id: 'visa', label: 'Visa Assistance', icon: 'globe', description: 'Visa documentation and application support' },
  { id: 'forex', label: 'Forex & Currency', icon: 'card', description: 'Currency exchange and forex cards' },
  { id: 'insurance', label: 'Travel Insurance', icon: 'shield', description: 'Travel protection plans' },
  { id: 'luxury', label: 'Luxury Properties', icon: 'star', description: 'Premium stays and resorts' },
  { id: 'events', label: 'Events', icon: 'ticket', description: 'Events and experiences' },
  { id: 'offers', label: 'Special Offers', icon: 'tag', description: 'Current deals and promotions' },
];

export default function ServiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const serviceId = Array.isArray(id) ? id[0] : id;

  if (serviceId === 'more') {
    return (
      <ScreenContainer scroll>
        <PageHeader title="More Services" subtitle="Additional travel services" showBack />
        <AppCard padding="none" style={styles.listCard}>
          {MORE_SERVICES.map((s, i) => (
            <MenuRow
              key={s.id}
              icon={s.icon}
              title={s.label}
              description={s.description}
              onPress={() => {
                // Phase 10 modules.
                if (s.id === 'luxury') router.push('/luxury');
                else if (s.id === 'events') router.push('/events' as never);
                else if (s.id === 'offers') router.push('/offers' as never);
                else router.push(`/service/${s.id}`);
              }}
              showDivider={i < MORE_SERVICES.length - 1}
            />
          ))}
        </AppCard>
      </ScreenContainer>
    );
  }

  const service = TRAVEL_SERVICES.find((s) => s.id === serviceId);
  const extra = MORE_SERVICES.find((s) => s.id === serviceId);
  const title = service?.label ?? extra?.label ?? 'Service';
  const icon = service?.icon ?? extra?.icon ?? 'more';

  return (
    <ScreenContainer scroll>
      <PageHeader title={title} subtitle="Coming soon" showBack />
      <View style={styles.placeholderCard}>
        <View style={styles.iconWrap}>
          <AppIcon name={icon} size={30} color={Colors.primary} />
        </View>
        <AppText variant="cardTitle">{title}</AppText>
        <AppText variant="bodySecondary" color="textSecondary" align="center">
          {extra?.description ?? 'This service is being prepared for the mobile app.'}
        </AppText>
        <AppText variant="caption" color="textMuted" align="center">
          Full functionality arrives in a later phase.
        </AppText>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  listCard: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.md,
  },
  placeholderCard: {
    marginTop: Spacing.xl,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
});
