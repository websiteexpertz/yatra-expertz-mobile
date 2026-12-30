import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccommodationSearch } from '@/components/accommodation/AccommodationSearch';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppText } from '@/components/ui/AppText';
import { PropertyCard } from '@/components/accommodation/PropertyCard';
import { useProperties } from '@/hooks/useAccommodation';
import { sortProperties } from '@/services/accommodationApi';
import type { AccommodationKind, StaySearchParams } from '@/types/accommodation';
import { Spacing } from '@/constants/theme';

export const ACCOMMODATION_PATHS: Record<AccommodationKind, string> = {
  hotel: 'hotels',
  homestay: 'homestays',
  luxury: 'luxury',
};

const KIND_TITLE: Record<AccommodationKind, string> = {
  hotel: 'Hotels',
  homestay: 'Homestays',
  luxury: 'Luxury Properties',
};

export function staySearchToQuery(params: StaySearchParams): string {
  const qs = new URLSearchParams();
  if (params.destination) qs.set('destination', params.destination);
  if (params.checkIn) qs.set('checkIn', params.checkIn);
  if (params.checkOut) qs.set('checkOut', params.checkOut);
  qs.set('adults', String(params.adults));
  qs.set('children', String(params.children));
  qs.set('rooms', String(params.rooms));
  return qs.toString();
}

export function parseStaySearchParams(raw: Record<string, string | string[] | undefined>): StaySearchParams {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
  const num = (v: string | string[] | undefined, fallback: number) => {
    const n = parseInt(one(v), 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };
  return {
    destination: one(raw.destination) || undefined,
    checkIn: one(raw.checkIn) || undefined,
    checkOut: one(raw.checkOut) || undefined,
    adults: Math.max(1, num(raw.adults, 2)),
    children: num(raw.children, 0),
    rooms: Math.max(1, num(raw.rooms, 1)),
  };
}

export type AccommodationSearchScreenProps = {
  kind: AccommodationKind;
};

/** Module landing screen: search form + a preview of available properties. */
export function AccommodationSearchScreen({ kind }: AccommodationSearchScreenProps) {
  const params = useLocalSearchParams<Record<string, string | string[]>>();
  const initial = useMemo(() => parseStaySearchParams(params), [params]);
  const { data: properties, status } = useProperties(kind);
  const preview = sortProperties(properties ?? [], 'recommended').slice(0, 4);

  const handleSearch = (params: StaySearchParams) => {
    router.push(`/${ACCOMMODATION_PATHS[kind]}/results?${staySearchToQuery(params)}` as never);
  };

  const openProperty = (id: string) => router.push(`/${ACCOMMODATION_PATHS[kind]}/${id}` as never);

  return (
    <ScreenContainer scroll>
      <PageHeader title={KIND_TITLE[kind]} subtitle="Find your perfect stay" showBack />
      <View style={styles.searchWrap}>
        <AccommodationSearch kind={kind} initial={initial} onSearch={handleSearch} />
      </View>
      <AppText variant="sectionHeading" style={styles.sectionTitle}>
        Popular {KIND_TITLE[kind].toLowerCase()}
      </AppText>
      {status === 'loading' ? (
        <AppText variant="bodySecondary" color="textSecondary">Loading…</AppText>
      ) : preview.length === 0 ? (
        <AppText variant="bodySecondary" color="textSecondary">
          No {KIND_TITLE[kind].toLowerCase()} are listed right now.
        </AppText>
      ) : (
        <View style={styles.list}>
          {preview.map((p) => (
            <PropertyCard key={p.id} property={p} onPress={(prop) => openProperty(prop.id)} />
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  searchWrap: { marginTop: Spacing.lg },
  sectionTitle: { marginTop: Spacing.xl, marginBottom: Spacing.sm },
  list: { gap: Spacing.md },
});
