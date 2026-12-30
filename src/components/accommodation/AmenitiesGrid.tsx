import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type AmenitiesGridProps = {
  amenities: string[];
};

function amenityIcon(name: string): 'globe' | 'star' | 'hotels' | 'location' | 'shield' | 'users' | 'card' {
  const n = name.toLowerCase();
  if (n.includes('wi-fi') || n.includes('wifi') || n.includes('internet')) return 'globe';
  if (n.includes('pool') || n.includes('spa') || n.includes('gym')) return 'star';
  if (n.includes('park') || n.includes('garage')) return 'hotels';
  if (n.includes('view') || n.includes('garden')) return 'location';
  if (n.includes('secure') || n.includes('safe') || n.includes('24')) return 'shield';
  if (n.includes('meal') || n.includes('food') || n.includes('restaurant') || n.includes('breakfast') || n.includes('dining')) return 'card';
  if (n.includes('family') || n.includes('kids') || n.includes('pet')) return 'users';
  return 'globe';
}

/** Renders only actual property amenities — no invented facilities. */
export function AmenitiesGrid({ amenities }: AmenitiesGridProps) {
  const unique = [...new Set(amenities.filter(Boolean))];
  if (unique.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <SectionHeader title="Amenities" />
      <View style={styles.grid}>
        {unique.map((a) => (
          <View key={a} style={styles.item} accessibilityLabel={`Amenity: ${a}`}>
            <AppIcon name={amenityIcon(a)} size={16} color={Colors.primary} />
            <AppText variant="caption" color="textSecondary" numberOfLines={2} style={styles.itemText}>
              {a}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    minWidth: '45%',
    flexGrow: 1,
  },
  itemText: { flex: 1 },
});
