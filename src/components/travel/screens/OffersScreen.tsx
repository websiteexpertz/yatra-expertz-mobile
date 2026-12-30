import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterChip } from '@/components/ui/FilterChip';
import { LoadingState } from '@/components/ui/LoadingState';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { OfferCard } from '@/components/travel/OfferCard';
import { TravelGate } from '@/components/travel/TravelGate';
import { OFFERS_API_ENABLED, fetchOffers, type OfferCategoryFilter } from '@/services/offersApi';
import type { TravelOffer } from '@/types/offers';
import { Spacing } from '@/constants/theme';

const CATEGORY_CHIPS: { value: OfferCategoryFilter; label: string }[] = [
  { value: 'all', label: 'All offers' },
  { value: 'hotel', label: 'Hotels' },
  { value: 'homestay', label: 'Homestays' },
];

/**
 * Offers & deals — verified active property offers only.
 * There is no coupon/promo-code endpoint upstream, so offers are
 * informational and route to the verified property detail.
 */
export function OffersScreen() {
  const [offers, setOffers] = useState<TravelOffer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [category, setCategory] = useState<OfferCategoryFilter>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!OFFERS_API_ENABLED) return;
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) setError(null);
    });
    fetchOffers(category, undefined, controller.signal)
      .then(setOffers)
      .catch((e) => {
        if (!controller.signal.aborted) {
          setOffers([]);
          setError(e instanceof Error ? e.message : 'Could not load offers.');
        }
      });
    return () => controller.abort();
  }, [category, reloadKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return offers ?? [];
    return (offers ?? []).filter((o) =>
      [o.title, o.offerHeadline, o.propertyName, o.location, o.city, o.state]
        .filter(Boolean)
        .some((s) => s!.toLowerCase().includes(q))
    );
  }, [offers, search]);

  const renderItem = useCallback(
    ({ item }: { item: TravelOffer }) => (
      <View style={styles.item}>
        <OfferCard offer={item} />
      </View>
    ),
    []
  );

  const header = useMemo(
    () => (
      <View style={styles.header}>
        <AppInput
          label="Search offers"
          value={search}
          onChangeText={setSearch}
          placeholder="Property, location, offer…"
          leadingIcon="search"
        />
        <View style={styles.chips}>
          {CATEGORY_CHIPS.map((c) => (
            <FilterChip key={c.value} label={c.label} selected={category === c.value} onPress={() => setCategory(c.value)} />
          ))}
        </View>
        <AppText variant="caption" color="textMuted">
          Offers shown are active, approved property deals. Final pricing is confirmed when you book with the property.
        </AppText>
      </View>
    ),
    [search, category]
  );

  return (
    <TravelGate enabled={OFFERS_API_ENABLED} moduleLabel="Offers & deals">
      <ScreenContainer scroll={false} padded={false} edges={['left', 'right']}>
        <PageHeader title="Offers & Deals" subtitle="Verified property offers" showBack />
        {offers === null && !error ? (
          <LoadingState label="Loading offers…" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(o) => o.id}
            renderItem={renderItem}
            ListHeaderComponent={header}
            ListEmptyComponent={
              <EmptyState
                icon="tag"
                title="No offers right now"
                message={search ? 'Try a different search.' : 'No active deals match this filter.'}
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
  item: {},
});
