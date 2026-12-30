import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/ui/SectionHeader';
import { OfferCard } from '@/components/travel/OfferCard';
import { PackageCard } from '@/components/travel/PackageCard';
import { fetchOffers } from '@/services/offersApi';
import { fetchPackages } from '@/services/packagesApi';
import type { TravelOffer } from '@/types/offers';
import type { TravelPackage } from '@/types/packages';
import { Spacing } from '@/constants/theme';
import { router } from 'expo-router';

const RAIL_LIMIT = 6;

/**
 * Phase 10 live Home rails. Rendered only when the corresponding module
 * gate is enabled — they fetch the verified catalog and route into the
 * real module screens. Render nothing on error/empty (honest absence).
 */
export function LivePackagesRail() {
  const [packages, setPackages] = useState<TravelPackage[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetchPackages(controller.signal)
      .then((list) => {
        const featured = list.filter((p) => p.featured);
        const rest = list.filter((p) => !p.featured);
        setPackages([...featured, ...rest].slice(0, RAIL_LIMIT));
      })
      .catch(() => setPackages([]));
    return () => controller.abort();
  }, []);

  if (packages.length === 0) return null;

  return (
    <View>
      <SectionHeader title="Holiday Packages" actionLabel="View All" onAction={() => router.push('/packages' as never)} />
      <FlatList
        data={packages}
        keyExtractor={(p) => p.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rail}
        ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
        renderItem={({ item }) => <PackageCard pkg={item} compact />}
      />
    </View>
  );
}

export function LiveOffersRail() {
  const [offers, setOffers] = useState<TravelOffer[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetchOffers('all', undefined, controller.signal)
      .then((list) => setOffers(list.slice(0, RAIL_LIMIT)))
      .catch(() => setOffers([]));
    return () => controller.abort();
  }, []);

  if (offers.length === 0) return null;

  return (
    <View>
      <SectionHeader title="Special Offers" actionLabel="View All" onAction={() => router.push('/offers' as never)} />
      <FlatList
        data={offers}
        keyExtractor={(o) => o.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rail}
        ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
        renderItem={({ item }) => (
          <View style={styles.offerWrap}>
            <OfferCard offer={item} />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.xs },
  offerWrap: { width: 300 },
});
