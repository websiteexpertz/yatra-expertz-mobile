import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { AccommodationSearch } from '@/components/accommodation/AccommodationSearch';
import { PropertyCard } from '@/components/accommodation/PropertyCard';
import { PropertyFiltersSheet, PropertySortSheet } from '@/components/accommodation/PropertyFilters';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useProperties } from '@/hooks/useAccommodation';
import { filterProperties, sortProperties } from '@/services/accommodationApi';
import { ACCOMMODATION_PATHS, parseStaySearchParams, staySearchToQuery } from '@/components/accommodation/screens/SearchScreen';
import type { AccommodationKind, PropertyFilters, SortOption, StaySearchParams } from '@/types/accommodation';
import { Colors, Radius, Spacing } from '@/constants/theme';

const KIND_TITLE: Record<AccommodationKind, string> = {
  hotel: 'Hotels',
  homestay: 'Homestays',
  luxury: 'Luxury Properties',
};

export type AccommodationResultsScreenProps = {
  kind: AccommodationKind;
};

/** Listing screen: search params → filtered/sorted property results. */
export function AccommodationResultsScreen({ kind }: AccommodationResultsScreenProps) {
  const params = useLocalSearchParams<Record<string, string | string[]>>();
  const search = useMemo(() => parseStaySearchParams(params), [params]);
  const { data: properties, status, refresh } = useProperties(kind);

  const [sort, setSort] = useState<SortOption>('recommended');
  const [filters, setFilters] = useState<PropertyFilters>({ amenities: [] });
  const [showSort, setShowSort] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  const results = useMemo(
    () => sortProperties(filterProperties(properties ?? [], search, filters), sort),
    [properties, search, filters, sort]
  );

  const activeFilterCount =
    filters.amenities.length +
    (filters.minPrice !== undefined || filters.maxPrice !== undefined ? 1 : 0) +
    (filters.minRating !== undefined ? 1 : 0);

  const summaryParts = [
    search.destination,
    search.checkIn && search.checkOut ? `${search.checkIn} → ${search.checkOut}` : undefined,
    `${search.adults + search.children} guest${search.adults + search.children === 1 ? '' : 's'}`,
  ].filter(Boolean);

  const handleNewSearch = (next: StaySearchParams) => {
    router.replace(`/${ACCOMMODATION_PATHS[kind]}/results?${staySearchToQuery(next)}` as never);
  };

  const openProperty = (id: string, propSearch?: StaySearchParams) => {
    const qs = staySearchToQuery(propSearch ?? search);
    router.push(`/${ACCOMMODATION_PATHS[kind]}/${id}?${qs}` as never);
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['left', 'right']}>
      <PageHeader
        title={KIND_TITLE[kind]}
        subtitle={summaryParts.join(' · ') || undefined}
        showBack
        rightAction={
          <Pressable onPress={() => setShowSearch(true)} accessibilityRole="button" accessibilityLabel="Modify search" hitSlop={8}>
            <AppIcon name="search" size={18} color={Colors.primary} />
          </Pressable>
        }
      />

      <View style={styles.controls}>
        <Pressable style={styles.controlBtn} onPress={() => setShowFilters(true)} accessibilityRole="button" accessibilityLabel="Filters">
          <AppIcon name="filter" size={15} color={Colors.primary} />
          <AppText variant="buttonSmall" color="primary">
            Filters{activeFilterCount ? ` (${activeFilterCount})` : ''}
          </AppText>
        </Pressable>
        <Pressable style={styles.controlBtn} onPress={() => setShowSort(true)} accessibilityRole="button" accessibilityLabel="Sort results">
          <AppIcon name="sort" size={15} color={Colors.primary} />
          <AppText variant="buttonSmall" color="primary">Sort</AppText>
        </Pressable>
        <AppText variant="caption" color="textMuted" style={styles.count}>
          {status === 'ready' ? `${results.length} result${results.length === 1 ? '' : 's'}` : ''}
        </AppText>
      </View>

      {status === 'loading' ? (
        <View style={styles.listContent}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.skeletonCard}>
              <Skeleton height={160} borderRadius={Radius.lg} />
              <Skeleton height={14} width="60%" style={styles.skelLine} />
              <Skeleton height={14} width="40%" />
            </View>
          ))}
        </View>
      ) : status === 'error' ? (
        <ErrorState title="Couldn't load stays" message="Check your connection and try again." onRetry={refresh} />
      ) : results.length === 0 ? (
        <EmptyState
          icon="searchOff"
          title="No stays found"
          message="Try a different destination, date range or fewer filters."
          actionLabel="Modify Search"
          onAction={() => setShowSearch(true)}
        />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={Colors.primary} />}
          renderItem={({ item }) => (
            <PropertyCard property={item} onPress={(p) => openProperty(p.id)} />
          )}
        />
      )}

      <PropertySortSheet visible={showSort} sort={sort} onSelect={setSort} onClose={() => setShowSort(false)} />
      <PropertyFiltersSheet
        visible={showFilters}
        properties={properties ?? []}
        filters={filters}
        onApply={setFilters}
        onClose={() => setShowFilters(false)}
      />
      <ModifySearchModal
        visible={showSearch}
        kind={kind}
        initial={search}
        onSearch={handleNewSearch}
        onClose={() => setShowSearch(false)}
      />
    </ScreenContainer>
  );
}

function ModifySearchModal({
  visible,
  kind,
  initial,
  onSearch,
  onClose,
}: {
  visible: boolean;
  kind: AccommodationKind;
  initial: StaySearchParams;
  onSearch: (p: StaySearchParams) => void;
  onClose: () => void;
}) {
  // Mount fresh each open so `initial` params take effect.
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer scroll padded={false} edges={['top', 'left', 'right', 'bottom']}>
        <AccommodationSearch kind={kind} initial={initial} compact onSearch={onSearch} />
      </ScreenContainer>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close search" style={styles.modalClose}>
        <AppIcon name="close" size={18} color={Colors.textOnPrimary} />
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  controlBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  count: { marginLeft: 'auto' },
  listContent: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.huge },
  skeletonCard: { gap: Spacing.sm },
  skelLine: { marginTop: Spacing.xs },
  modalClose: {
    position: 'absolute',
    top: Spacing.lg,
    right: Spacing.lg,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
