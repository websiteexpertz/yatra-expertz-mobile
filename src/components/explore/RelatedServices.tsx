import { StyleSheet, View } from 'react-native';

import { AppCard } from '@/components/ui/AppCard';
import { MenuRow } from '@/components/travel/MenuRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { IconName } from '@/constants/icons';
import { Spacing } from '@/constants/theme';

export type RelatedServiceLink = {
  id: string;
  label: string;
  icon: IconName;
  description: string;
};

export type RelatedServicesProps = {
  services: RelatedServiceLink[];
  onServicePress: (service: RelatedServiceLink) => void;
};

/** Travel-service shortcuts shown on location detail pages. */
export function RelatedServices({ services, onServicePress }: RelatedServicesProps) {
  if (services.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <SectionHeader title="Related Travel Services" />
      <AppCard padding="none" style={styles.card}>
        {services.map((s, i) => (
          <MenuRow
            key={s.id}
            icon={s.icon}
            title={s.label}
            description={s.description}
            onPress={() => onServicePress(s)}
            showDivider={i < services.length - 1}
          />
        ))}
      </AppCard>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.sm,
  },
  card: {
    paddingHorizontal: Spacing.md,
  },
});
