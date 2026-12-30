import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { CityCard } from '@/components/explore/CityCard';
import { CategoryFilters } from '@/components/explore/CategoryFilters';
import { ExploreDestinationCard } from '@/components/explore/ExploreDestinationCard';
import { ExploreTabs } from '@/components/explore/ExploreTabs';
import { StateCard } from '@/components/explore/StateCard';
import { ScenicHeader } from '@/components/layout/ScenicHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterChip } from '@/components/ui/FilterChip';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { searchExploreCatalog } from '@/constants/explore';
import { useExploreData } from '@/hooks/useExploreData';
import { useExploreSearch } from '@/hooks/useExploreSearch';
import type {
  DestinationCategory,
  ExploreCity,
  ExploreDestination,
  ExploreState,
  ExploreTab,
} from '@/types/explore';
import { Colors, Radius, Spacing } from '@/constants/theme';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function ExploreScreen() {
  const params = useLocalSearchParams<{ q?: string; tab?: string; focus?: string }>();
  const { catalog, status, usingFixtures, refreshing, refresh } = useExploreData();

  // Initial params are applied lazily via useState initializers; later
  // param changes are applied once per distinct param set (deferred), so
  // stale params never overwrite searches the user has since typed.
  const [query, setQuery] = useState(() => firstParam(params.q)?.trim() ?? '');
  const [tab, setTab] = useState<ExploreTab>(() => {
    const t = firstParam(params.tab);
    return t === 'cities' || t === 'destinations' || t === 'states' ? t : 'states';
  });
  const [stateFilter, setStateFilter] = useState<string>('');
  const [category, setCategory] = useState<DestinationCategory | undefined>(undefined);
  const [searchAutoFocus, setSearchAutoFocus] = useState(() => firstParam(params.focus) === 'search');
  const lastParamSig = useRef(
    `${firstParam(params.q) ?? ''}|${firstParam(params.tab) ?? ''}|${firstParam(params.focus) ?? ''}`
  );

  useEffect(() => {
    const q = firstParam(params.q)?.trim();
    const t = firstParam(params.tab);
    const f = firstParam(params.focus);
    const sig = `${q ?? ''}|${t ?? ''}|${f ?? ''}`;
    if (sig === lastParamSig.current || sig === '||') return;
    lastParamSig.current = sig;
    const timer = setTimeout(() => {
      if (q) setQuery(q);
      if (t === 'states' || t === 'cities' || t === 'destinations') setTab(t);
      if (f === 'search') setSearchAutoFocus(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [params.q, params.tab, params.focus]);

  const searching = query.trim().length > 0;
  const { debouncedQuery, results, resultCount, searching: remoteSearching } =
    useExploreSearch(query, catalog);

  const showSearchResults = searching && debouncedQuery.trim().length > 0;

  // --- Tab content ---
  const states = catalog.states;

  const cities = useMemo(() => {
    let list = catalog.cities;
    if (stateFilter) {
      const state = catalog.states.find((s) => s.id === stateFilter || s.name === stateFilter);
      list = list.filter(
        (c) => c.stateId === state?.id || c.stateName === state?.name || c.stateName === stateFilter
      );
    }
    return list;
  }, [catalog, stateFilter]);

  const destinations = useMemo(() => {
    let list = catalog.destinations;
    if (category) list = list.filter((d) => d.category === category);
    if (stateFilter && tab === 'destinations') {
      const state = catalog.states.find((s) => s.id === stateFilter || s.name === stateFilter);
      list = list.filter((d) => d.stateId === state?.id || d.stateName === state?.name || d.stateName === stateFilter);
    }
    return list;
  }, [catalog, category, stateFilter, tab]);

  const stateOptions = catalog.states;

  const goState = (s: ExploreState) => router.push(`/state/${s.slug || s.id}`);
  const goCity = (c: ExploreCity) => router.push(`/city/${c.slug || c.id}`);
  const goDestination = (d: ExploreDestination) => router.push(`/destination/${d.slug || d.id}`);

  const handleNotifications = () => {
    Alert.alert('Notifications', 'Push notifications are coming in a future update.');
  };

  const renderStateGrid = (items: ExploreState[]) => (
    <View style={styles.grid}>
      {items.map((s) => (
        <View key={s.id} style={styles.gridItem}>
          <StateCard state={s} onPress={() => goState(s)} />
        </View>
      ))}
    </View>
  );

  const loading = status === 'loading';

  return (
    <ScreenContainer
      scroll
      padded={false}
      edges={['left', 'right', 'bottom']}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.primary} />
      }>
      <ScenicHeader
        title="Explore"
        subtitle="Discover your next destination"
        showLogo
        showSearch
        searchPlaceholder="Search states, cities, destinations"
        searchValue={query}
        onSearchChangeText={setQuery}
        searchAutoFocus={searchAutoFocus}
        onNotificationPress={handleNotifications}
        height={200}
      />

      <View style={styles.body}>
        {status === 'error' ? (
          <ErrorState
            title="Couldn't load explore"
            message="Check your connection and try again."
            onRetry={refresh}
          />
        ) : showSearchResults ? (
          <SearchResults
            results={results}
            count={resultCount}
            searching={remoteSearching}
            onState={goState}
            onCity={goCity}
            onDestination={goDestination}
          />
        ) : (
          <>
            <ExploreTabs selected={tab} onSelect={(t) => { setTab(t); setStateFilter(''); setCategory(undefined); }} />

            {loading ? (
              <View style={styles.skeletonWrap}>
                <Skeleton width="100%" height={120} borderRadius={Radius.lg} />
                <Skeleton width="100%" height={120} borderRadius={Radius.lg} />
                <Skeleton width="100%" height={120} borderRadius={Radius.lg} />
              </View>
            ) : tab === 'states' ? (
              states.length === 0 ? (
                <EmptyState icon="map" title="No states yet" message="States will appear here once the catalog is connected." />
              ) : (
                renderStateGrid(states)
              )
            ) : tab === 'cities' ? (
              <>
                <StateFilterChips states={stateOptions} selected={stateFilter} onSelect={setStateFilter} />
                {cities.length === 0 ? (
                  <EmptyState
                    icon="searchOff"
                    title="No cities found"
                    message={stateFilter ? 'No cities listed for this state yet.' : 'No cities to show right now.'}
                  />
                ) : (
                  <FlatList
                    data={cities}
                    keyExtractor={(c) => c.id}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.hList}
                    ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
                    renderItem={({ item }) => <CityCard city={item} onPress={() => goCity(item)} />}
                  />
                )}
              </>
            ) : (
              <>
                <CategoryFilters catalog={catalog} selected={category} onSelect={setCategory} />
                {destinations.length === 0 ? (
                  <EmptyState
                    icon="searchOff"
                    title="No destinations found"
                    message={category ? 'Try a different category.' : 'No destinations to show right now.'}
                    actionLabel={category ? 'Clear filter' : undefined}
                    onAction={category ? () => setCategory(undefined) : undefined}
                  />
                ) : (
                  <View style={styles.destList}>
                    {destinations.map((d) => (
                      <ExploreDestinationCard key={d.id} destination={d} onPress={() => goDestination(d)} />
                    ))}
                  </View>
                )}
              </>
            )}

            {usingFixtures ? (
              <AppText variant="caption" color="textMuted" align="center" style={styles.fixtureNote}>
                Explore preview — live catalog connects once the backend URL is configured.
              </AppText>
            ) : null}
          </>
        )}
      </View>
    </ScreenContainer>
  );
}

function StateFilterChips({
  states,
  selected,
  onSelect,
}: {
  states: ExploreState[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  if (states.length === 0) return null;
  return (
    <View>
      <FlatList
        data={[{ id: '', name: 'All States' }, ...states.map((s) => ({ id: s.id, name: s.name }))]}
        keyExtractor={(s) => s.id || 'all'}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.hList}
        ItemSeparatorComponent={() => <View style={{ width: Spacing.sm }} />}
        renderItem={({ item }) => (
          <FilterChip
            label={item.name}
            selected={selected === item.id}
            onPress={() => onSelect(item.id)}
            accessibilityLabel={`Filter cities by ${item.name}`}
          />
        )}
      />
    </View>
  );
}

function SearchResults({
  results,
  count,
  searching,
  onState,
  onCity,
  onDestination,
}: {
  results: ReturnType<typeof searchExploreCatalog>;
  count: number;
  searching: boolean;
  onState: (s: ExploreState) => void;
  onCity: (c: ExploreCity) => void;
  onDestination: (d: ExploreDestination) => void;
}) {
  const empty = count === 0 && !searching;
  return (
    <View style={styles.resultsWrap}>
      <AppText variant="bodySecondary" color="textSecondary">
        {searching
          ? 'Searching…'
          : count > 0
            ? `${count} result${count === 1 ? '' : 's'}`
            : 'No results'}
      </AppText>
      {empty ? (
        <EmptyState
          icon="searchOff"
          title="No matches found"
          message="Try a different state, city or destination name."
        />
      ) : (
        <>
          {results.states.length > 0 ? (
            <View>
              <SectionHeader title="States" />
              <View style={styles.grid}>
                {results.states.map((s) => (
                  <View key={s.id} style={styles.gridItem}>
                    <StateCard state={s} onPress={() => onState(s)} />
                  </View>
                ))}
              </View>
            </View>
          ) : null}
          {results.cities.length > 0 ? (
            <View>
              <SectionHeader title="Cities" />
              <FlatList
                data={results.cities}
                keyExtractor={(c) => c.id}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.hList}
                ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
                renderItem={({ item }) => <CityCard city={item} onPress={() => onCity(item)} />}
              />
            </View>
          ) : null}
          {results.destinations.length > 0 ? (
            <View>
              <SectionHeader title="Destinations" />
              <View style={styles.destList}>
                {results.destinations.map((d) => (
                  <ExploreDestinationCard key={d.id} destination={d} onPress={() => onDestination(d)} />
                ))}
              </View>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: Spacing.huge,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  gridItem: {
    width: '47%',
    flexGrow: 1,
  },
  hList: {
    paddingVertical: Spacing.sm,
  },
  destList: {
    gap: Spacing.md,
  },
  skeletonWrap: {
    gap: Spacing.md,
  },
  resultsWrap: {
    gap: Spacing.lg,
  },
  fixtureNote: {
    marginTop: Spacing.sm,
  },
});
