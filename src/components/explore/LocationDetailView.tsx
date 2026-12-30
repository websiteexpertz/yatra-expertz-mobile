import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/ui/IconButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { LocationHeroCarousel } from '@/components/explore/LocationHeroCarousel';
import { LocationOverview } from '@/components/explore/LocationOverview';
import { RelatedLocations } from '@/components/explore/RelatedLocations';
import { RelatedServices, type RelatedServiceLink } from '@/components/explore/RelatedServices';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import {
  categoryLabel,
  findCity,
  findDestination,
  findState,
} from '@/constants/explore';
import { useExploreData } from '@/hooks/useExploreData';
import type { ExploreCity, ExploreDestination, ExploreKind, ExploreState } from '@/types/explore';
import { Colors, Spacing } from '@/constants/theme';

const RELATED_LIMIT = 6;

const LOCATION_SERVICES: RelatedServiceLink[] = [
  { id: 'hotels', label: 'Hotels', icon: 'hotels', description: 'Stays near this location' },
  { id: 'homestays', label: 'Homestays', icon: 'homestays', description: 'Local homestay options' },
  { id: 'cabs', label: 'Cabs', icon: 'cabs', description: 'Cab and transfer services' },
  { id: 'packages', label: 'Packages', icon: 'packages', description: 'Curated travel packages' },
];

type Resolved =
  | { kind: 'state'; record: ExploreState }
  | { kind: 'city'; record: ExploreCity }
  | { kind: 'destination'; record: ExploreDestination };

export type LocationDetailViewProps = {
  kind: ExploreKind;
  /** Slug or id from the route param. */
  slug: string;
};

/**
 * Shared detail screen for /state/[slug], /city/[slug] and
 * /destination/[slug]. Resolves the record from the Explore catalog
 * (fixtures in dev, live catalog when the API is configured) and renders
 * the verified sections only — optional content is hidden when absent.
 */
export function LocationDetailView({ kind, slug }: LocationDetailViewProps) {
  const insets = useSafeAreaInsets();
  const { catalog, status, refresh } = useExploreData();

  const resolved = useMemo<Resolved | null>(() => {
    if (kind === 'state') {
      const record = findState(catalog, slug);
      return record ? { kind, record } : null;
    }
    if (kind === 'city') {
      const record = findCity(catalog, slug);
      return record ? { kind, record } : null;
    }
    const record = findDestination(catalog, slug);
    return record ? { kind, record } : null;
  }, [catalog, kind, slug]);

  if (status === 'loading') {
    return (
      <ScreenContainer scroll={false} padded={false} edges={['left', 'right']}>
        <LoadingState label="Loading location…" />
      </ScreenContainer>
    );
  }

  if (status === 'error') {
    return (
      <ScreenContainer scroll padded={false} edges={['left', 'right']}>
        <View style={styles.errorWrap}>
          <ErrorState
            title="Couldn't load this location"
            message="Check your connection and try again."
            onRetry={refresh}
          />
        </View>
      </ScreenContainer>
    );
  }

  if (!resolved) {
    return (
      <ScreenContainer scroll padded={false} edges={['left', 'right']}>
        <View style={styles.errorWrap}>
          <EmptyState
            icon="searchOff"
            title="Location not found"
            message="This location may be unavailable or no longer published."
            actionLabel="Go Back"
            onAction={() => router.back()}
          />
        </View>
      </ScreenContainer>
    );
  }

  const { record } = resolved;
  const name = record.name;
  const images = (record.images ?? []).filter(Boolean);
  if (record.image && !images.includes(record.image)) images.unshift(record.image);

  const contextLine =
    resolved.kind === 'state'
      ? 'State'
      : resolved.kind === 'city'
        ? [resolved.record.stateName, 'City'].filter(Boolean).join(' · ')
        : [
            resolved.record.cityName,
            resolved.record.stateName,
            categoryLabel(resolved.record.category),
          ]
            .filter(Boolean)
            .join(' · ');

  // Related content — derived only from records that actually exist.
  const relatedCities =
    resolved.kind === 'state'
      ? catalog.cities.filter((c) => c.stateId === record.id || c.stateName === name).slice(0, RELATED_LIMIT)
      : [];
  const relatedDestinations =
    resolved.kind === 'state'
      ? catalog.destinations.filter((d) => d.stateId === record.id || d.stateName === name).slice(0, RELATED_LIMIT)
      : resolved.kind === 'city'
        ? catalog.destinations
            .filter((d) => d.stateId === resolved.record.stateId || d.stateName === resolved.record.stateName)
            .slice(0, RELATED_LIMIT)
        : catalog.destinations
            .filter((d) => d.id !== record.id && (d.stateId === resolved.record.stateId || d.stateName === resolved.record.stateName))
            .slice(0, RELATED_LIMIT);

  const parentState =
    resolved.kind !== 'state'
      ? catalog.states.find((s) => s.id === resolved.record.stateId || s.name === resolved.record.stateName)
      : undefined;

  const goCity = (city: ExploreCity) => router.push(`/city/${city.slug || city.id}`);
  const goDestination = (d: ExploreDestination) => router.push(`/destination/${d.slug || d.id}`);

  const handleService = (service: RelatedServiceLink) => {
    // Phase 8: accommodation entries open the real module search with the
    // verified location name prefilled.
    if (service.id === 'hotels' || service.id === 'homestays') {
      router.push(`/${service.id}?destination=${encodeURIComponent(name)}`);
      return;
    }
    // Phase 9: transportation modules open their real screens.
    if (service.id === 'flights' || service.id === 'buses' || service.id === 'cabs' || service.id === 'trains') {
      router.push(`/${service.id}` as never);
      return;
    }
    router.push(`/service/${service.id}?location=${encodeURIComponent(name)}`);
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['left', 'right', 'bottom']}>
      <View>
        <LocationHeroCarousel
          images={images}
          title={name}
          subtitle={record.tagline}
          height={252 + insets.top}
        />
        <View style={[styles.backWrap, { top: insets.top + Spacing.sm }]}>
          <IconButton
            icon="back"
            accessibilityLabel="Go back"
            variant="surface"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/explore'))}
          />
        </View>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}>
        <LocationOverview
          title={name}
          subtitle={contextLine}
          description={record.description}
        />

        {relatedCities.length > 0 ? (
          <RelatedLocations
            kind="cities"
            title="Popular Cities"
            cities={relatedCities}
            onCityPress={goCity}
          />
        ) : null}

        {relatedDestinations.length > 0 ? (
          <RelatedLocations
            kind="destinations"
            title={resolved.kind === 'destination' ? 'Related Destinations' : 'Popular Destinations'}
            destinations={relatedDestinations}
            onDestinationPress={goDestination}
          />
        ) : null}

        {parentState ? (
          <Pressable
            onPress={() => router.push(`/state/${parentState.slug || parentState.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`Explore ${parentState.name}`}
            style={({ pressed }) => [styles.parentLink, pressed && styles.pressed]}>
            <AppIcon name="map" size={16} color={Colors.primary} />
            <AppText variant="buttonSmall" color="primary">
              Explore {parentState.name}
            </AppText>
            <AppIcon name="chevronRight" size={16} color={Colors.primary} />
          </Pressable>
        ) : null}

        <RelatedServices services={LOCATION_SERVICES} onServicePress={handleService} />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  backWrap: {
    position: 'absolute',
    left: Spacing.lg,
    zIndex: 2,
  },
  body: {
    padding: Spacing.lg,
    gap: Spacing.xl,
    paddingBottom: Spacing.huge,
  },
  errorWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  parentLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    alignSelf: 'flex-start',
  },
  pressed: {
    opacity: 0.7,
  },
});
