import { router } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { DestinationCard } from '@/components/travel/DestinationCard';
import { Skeleton } from '@/components/ui/Skeleton';
import type { HomeDestination } from '@/types/home';
import { Radius, ScreenPadding, Spacing } from '@/constants/theme';

export type PopularDestinationsProps = {
  destinations: HomeDestination[];
  loading?: boolean;
};

export function PopularDestinations({ destinations, loading }: PopularDestinationsProps) {
  return (
    <View>
      <SectionHeader
        title="Popular Destinations"
        actionLabel="View All"
        onAction={() => router.push('/explore?tab=destinations')}
      />
      <View style={styles.listWrap}>
        {loading ? (
          <View style={styles.skeletonRow}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} width={150} height={140} borderRadius={Radius.lg} />
            ))}
          </View>
        ) : destinations.length === 0 ? (
          <AppText variant="bodySecondary" color="textSecondary">
            No destinations to show right now.
          </AppText>
        ) : (
          <FlatList
            data={destinations}
            keyExtractor={(d) => d.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
            renderItem={({ item }) => (
              <DestinationCard
                name={item.name}
                state={item.state}
                image={item.image}
                onPress={() => router.push(`/destination/${item.id}`)}
              />
            )}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  listWrap: {
    marginHorizontal: -ScreenPadding,
    marginTop: Spacing.md,
  },
  listContent: {
    paddingHorizontal: ScreenPadding,
  },
  skeletonRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: ScreenPadding,
  },
});
