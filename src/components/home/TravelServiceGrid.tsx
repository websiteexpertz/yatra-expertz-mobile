import { StyleSheet, View } from 'react-native';

import { ServiceTile } from '@/components/travel/ServiceTile';
import { TRAVEL_SERVICES } from '@/constants/services';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type TravelServiceGridProps = {
  onServicePress?: (serviceId: string) => void;
};

/** Exactly 8 services in a fixed 4-column × 2-row grid (no horizontal scroll). */
export function TravelServiceGrid({ onServicePress }: TravelServiceGridProps) {
  return (
    <View style={styles.grid} accessibilityLabel="Travel services">
      {TRAVEL_SERVICES.map((service) => (
        <View key={service.id} style={styles.cell}>
          <ServiceTile
            label={service.label}
            icon={service.icon}
            onPress={onServicePress ? () => onServicePress(service.id) : undefined}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  cell: {
    width: '25%',
  },
});
