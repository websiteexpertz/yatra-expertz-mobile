import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterChip } from '@/components/ui/FilterChip';
import { LoadingState } from '@/components/ui/LoadingState';
import { SearchBar } from '@/components/ui/SearchBar';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PackageCard } from '@/components/travel/PackageCard';
import { TravelGate } from '@/components/travel/TravelGate';
import { PACKAGES_API_ENABLED, fetchPackages } from '@/services/packagesApi';
import type { TravelPackage } from '@/types/packages';
import { Spacing } from '@/constants/theme';

/** Client-side filters over the verified catalog — no invented facets. */
function categoryOf(pkg: TravelPackage): string {
  return pkg.category?.trim() || 'Other';
}

export function PackagesScreen() {
  const [packages, setPackages] = useState<TravelPackage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!PACKAGES_API_ENABLED) return;
    const controller = new AbortController();
    // Deferred so the state clear never runs synchronously inside the effect.
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) setError(null);
    });
    fetchPackages(controller.signal)
      .then((list) => setPackages(list))
      .catch((e) => {
        if (!controller.signal.aborted) {
          setPackages([]);
          setError(e instanceof Error ? e.message : 'Could not load packages.');
        }
      });
    return () => controller.abort();
  }, [reloadKey]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    (packages ?? []).forEach((p) => set.add(categoryOf(p)));
    return ['All', ...Array.from(set).sort()];
  }, [packages]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (packages ?? []).filter((p) => {
      if (category !== 'All' && categoryOf(p) !== category) return false;
      if (!q) return true;
      return [p.title, p.description, p.startingPoint, p.category]
        .filter(Boolean)
        .some((s) => s!.toLowerCase().includes(q));
    });
  }, [packages, search, category]);

  const renderItem = useCallback(
    ({ item }: { item: TravelPackage }) => (
      <View style={styles.item}>
        <PackageCard pkg={item} />
      </View>
    ),
    []
  );

  const listHeader = useMemo(
    () => (
      <View style={styles.header}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search packages, destinations…" />
        {categories.length > 2 ? (
          <View style={styles.chips}>
            {categories.map((c) => (
              <FilterChip key={c} label={c} selected={category === c} onPress={() => setCategory(c)} />
            ))}
          </View>
        ) : null}
      </View>
    ),
    [search, categories, category]
  );

  return (
    <TravelGate enabled={PACKAGES_API_ENABLED} moduleLabel="Holiday packages">
      <ScreenContainer scroll={false} padded={false} edges={['left', 'right']}>
        <PageHeader title="Holiday Packages" subtitle="Curated trips — enquire for a verified quote" showBack />
        {packages === null && !error ? (
          <LoadingState label="Loading packages…" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(p) => p.id}
            renderItem={renderItem}
            ListHeaderComponent={listHeader}
            ListEmptyComponent={
              <EmptyState
                icon="searchOff"
                title="No packages found"
                message={search || category !== 'All' ? 'Try a different search or category.' : 'No packages are published right now.'}
              />
            }
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          />
        )}
      </ScreenContainer>
    </TravelGate>
  );
}

const styles = StyleSheet.create({
  list: { padding: Spacing.lg, paddingTop: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.huge },
  header: { gap: Spacing.md, marginBottom: Spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  item: { marginBottom: Spacing.sm },
});
