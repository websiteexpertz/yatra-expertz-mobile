import { FlatList, StyleSheet, View } from 'react-native';

import { FilterChip } from '@/components/ui/FilterChip';
import { EXPLORE_CATEGORIES, categoriesInCatalog } from '@/constants/explore';
import type { DestinationCategory, ExploreCatalog } from '@/types/explore';
import { ScreenPadding, Spacing } from '@/constants/theme';

export type CategoryFiltersProps = {
  catalog: ExploreCatalog;
  selected?: DestinationCategory;
  onSelect: (category?: DestinationCategory) => void;
};

/**
 * Horizontal destination-category chips. Only categories actually present
 * in the loaded catalog are shown — categories are never invented.
 */
export function CategoryFilters({ catalog, selected, onSelect }: CategoryFiltersProps) {
  const present = categoriesInCatalog(catalog);
  if (present.length === 0) return null;

  const chips: { id?: DestinationCategory; label: string }[] = [
    { id: undefined, label: 'All' },
    ...EXPLORE_CATEGORIES.filter((c) => present.includes(c.id)).map((c) => ({
      id: c.id as DestinationCategory | undefined,
      label: c.label,
    })),
  ];

  return (
    <View style={styles.wrap}>
      <FlatList
        data={chips}
        keyExtractor={(c) => c.label}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ width: Spacing.sm }} />}
        renderItem={({ item }) => (
          <FilterChip
            label={item.label}
            selected={selected === item.id}
            onPress={() => onSelect(item.id)}
            accessibilityLabel={`Filter by ${item.label}`}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: -ScreenPadding,
  },
  list: {
    paddingHorizontal: ScreenPadding,
  },
});
