import { FlatList, StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/ui/SectionHeader';
import { DestinationCard } from '@/components/travel/DestinationCard';
import { CityCard } from '@/components/explore/CityCard';
import type { ExploreCity, ExploreDestination } from '@/types/explore';
import { ScreenPadding, Spacing } from '@/constants/theme';

export type RelatedLocationsProps = {
  kind: 'cities' | 'destinations';
  title: string;
  cities?: ExploreCity[];
  destinations?: ExploreDestination[];
  onCityPress?: (city: ExploreCity) => void;
  onDestinationPress?: (destination: ExploreDestination) => void;
};

/** Horizontal "Popular …" rail used on state/city/destination detail pages. */
export function RelatedLocations({
  kind,
  title,
  cities = [],
  destinations = [],
  onCityPress,
  onDestinationPress,
}: RelatedLocationsProps) {
  const items = kind === 'cities' ? cities : destinations;
  if (items.length === 0) return null;

  return (
    <View>
      <SectionHeader title={title} />
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
        renderItem={({ item }) =>
          kind === 'cities' ? (
            <CityCard city={item as ExploreCity} onPress={onCityPress ? () => onCityPress(item as ExploreCity) : undefined} />
          ) : (
            <DestinationCard
              name={(item as ExploreDestination).name}
              state={(item as ExploreDestination).stateName}
              image={(item as ExploreDestination).image}
              onPress={onDestinationPress ? () => onDestinationPress(item as ExploreDestination) : undefined}
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: ScreenPadding,
    paddingVertical: Spacing.sm,
  },
});
