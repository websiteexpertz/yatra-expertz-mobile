import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AmenitiesGrid } from '@/components/accommodation/AmenitiesGrid';
import { AvailabilityCalendar } from '@/components/accommodation/AvailabilityCalendar';
import { PropertyGallery } from '@/components/accommodation/PropertyGallery';
import { PropertyLocation, PropertyPolicies } from '@/components/accommodation/PropertyDetails';
import { formatINR, PropertyCard } from '@/components/accommodation/PropertyCard';
import { RoomCard } from '@/components/accommodation/RoomCard';
import { StickyBookingBar } from '@/components/accommodation/StickyBookingBar';
import { parseStaySearchParams } from '@/components/accommodation/screens/SearchScreen';
import { IconButton } from '@/components/ui/IconButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { useBookingDraft } from '@/context/BookingContext';
import { useAvailability, useProperties, useProperty } from '@/hooks/useAccommodation';
import { sortProperties } from '@/services/accommodationApi';
import type { AccommodationKind, StaySearchParams } from '@/types/accommodation';
import { formatDisplayDate, nightsBetween } from '@/utils/dates';
import { Colors, Radius, Spacing } from '@/constants/theme';

const KIND_TITLE: Record<AccommodationKind, string> = {
  hotel: 'Hotel',
  homestay: 'Homestay',
  luxury: 'Luxury Stay',
};

export type AccommodationDetailScreenProps = {
  kind: AccommodationKind;
};

/** Property detail: gallery, verified info, availability, rooms, sticky CTA. */
export function AccommodationDetailScreen({ kind }: AccommodationDetailScreenProps) {
  const params = useLocalSearchParams<Record<string, string | string[]>>();
  const id = Array.isArray(params.id) ? params.id[0] : (params.id ?? '');
  const searchParams = useMemo(() => parseStaySearchParams(params), [params]);

  const { data: property, status, refresh } = useProperty(kind, id);
  const [checkIn, setCheckIn] = useState(searchParams.checkIn);
  const [checkOut, setCheckOut] = useState(searchParams.checkOut);

  const { data: availability } = useAvailability(
    kind,
    property?.id,
    property && property.rooms.length > 0 ? property.rooms[0]?.id : undefined
  );
  const { startDraft } = useBookingDraft();
  const { data: allProperties } = useProperties(kind);

  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;
  const datesValid = nights >= 1;

  const related = useMemo(() => {
    if (!property || !allProperties) return [];
    return sortProperties(
      allProperties.filter((p) => p.id !== property.id && p.city === property.city),
      'recommended'
    ).slice(0, 3);
  }, [property, allProperties]);

  const goRooms = () => {
    if (!property) return;
    const search: StaySearchParams = {
      ...searchParams,
      checkIn: checkIn || undefined,
      checkOut: checkOut || undefined,
    };
    startDraft(property, search);
    router.push('/booking/rooms');
  };

  if (status === 'loading') {
    return (
      <View style={styles.loadingWrap}>
        <Skeleton height={280} borderRadius={0} />
        <View style={styles.loadingBody}>
          <Skeleton height={22} width="70%" />
          <Skeleton height={14} width="45%" style={styles.skelGap} />
          <Skeleton height={14} width="90%" style={styles.skelGap} />
        </View>
      </View>
    );
  }

  if (status === 'error') {
    return (
      <View style={styles.errorWrap}>
        <ErrorState title="Couldn't load this property" message="Check your connection and try again." onRetry={refresh} />
      </View>
    );
  }

  if (!property) {
    return (
      <View style={styles.errorWrap}>
        <EmptyState
          icon="searchOff"
          title="Property not found"
          message="This property may be unpublished or no longer available."
          actionLabel="Go Back"
          onAction={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      </View>
    );
  }

  const hasRooms = property.rooms.length > 0;

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View>
          <PropertyGallery images={property.images.length ? property.images : property.image ? [property.image] : []} name={property.name} height={280} />
          <View style={styles.backWrap}>
            <IconButton icon="back" accessibilityLabel="Go back" variant="surface" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.titleBlock}>
            <View style={styles.titleRow}>
              <AppText variant="pageTitle" style={styles.title}>{property.name}</AppText>
              <View style={styles.kindBadge}>
                <AppText variant="caption" color="primary" style={styles.kindBadgeText}>{KIND_TITLE[kind]}</AppText>
              </View>
            </View>
            <View style={styles.locationRow}>
              <AppIcon name="location" size={14} color={Colors.textMuted} />
              <AppText variant="bodySecondary" color="textSecondary" style={styles.locationText}>
                {property.location || 'India'}
              </AppText>
              {property.rating !== undefined && property.rating > 0 ? (
                <View style={styles.ratingPill}>
                  <AppIcon name="star" size={12} color={Colors.warning} />
                  <AppText variant="caption" style={styles.ratingText}>
                    {property.rating.toFixed(1)}{property.reviews ? ` (${property.reviews})` : ''}
                  </AppText>
                </View>
              ) : null}
            </View>
            {property.price > 0 ? (
              <AppText variant="body" style={styles.priceLine}>
                From <AppText variant="body" color="primary" style={styles.priceValue}>{formatINR(property.price)}</AppText> / night
              </AppText>
            ) : null}
          </View>

          {property.isFixture ? (
            <View style={styles.fixtureBanner}>
              <AppIcon name="info" size={14} color={Colors.warning} />
              <AppText variant="caption" color="warning" style={styles.fixtureText}>
                Fixture property — development preview, not live inventory.
              </AppText>
            </View>
          ) : null}

          <AmenitiesGrid amenities={property.amenities} />

          <View style={styles.section}>
            <SectionHeader title="Availability" />
            <View style={styles.availabilityCard}>
              <AvailabilityCalendar
                availability={availability}
                checkIn={checkIn}
                checkOut={checkOut}
                onSelectRange={(ci, co) => {
                  setCheckIn(ci);
                  setCheckOut(co);
                }}
              />
              {checkIn && checkOut && datesValid ? (
                <AppText variant="caption" color="textSecondary" style={styles.staySummary}>
                  {formatDisplayDate(checkIn)} → {formatDisplayDate(checkOut)} · {nights} night{nights === 1 ? '' : 's'}
                </AppText>
              ) : null}
            </View>
          </View>

          <View style={styles.section}>
            <SectionHeader title={hasRooms ? `Rooms (${property.rooms.length})` : 'Booking option'} />
            {hasRooms ? (
              <View style={styles.roomsList}>
                {property.rooms.map((room) => (
                  <RoomCard
                    key={room.id}
                    room={room}
                    nights={datesValid ? nights : undefined}
                    maxSelectable={room.availability}
                  />
                ))}
              </View>
            ) : (
              <View style={styles.wholePropertyCard}>
                <View style={styles.wholeBody}>
                  <AppText variant="cardTitle">Entire property</AppText>
                  <AppText variant="caption" color="textSecondary">
                    {property.maxGuests ? `Sleeps up to ${property.maxGuests} guests` : 'Whole-property booking'}
                    {property.price > 0 ? ` · ${formatINR(property.price)}/night` : ''}
                  </AppText>
                </View>
              </View>
            )}
          </View>

          <PropertyPolicies property={property} />
          <PropertyLocation property={property} />

          {related.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title="Similar stays" />
              <View style={styles.relatedList}>
                {related.map((p) => (
                  <PropertyCard key={p.id} property={p} onPress={(rp) => router.push(`/${kind === 'hotel' ? 'hotels' : kind === 'homestay' ? 'homestays' : 'luxury'}/${rp.id}` as never)} />
                ))}
              </View>
            </View>
          ) : null}

          <View style={{ height: 90 }} />
        </View>
      </ScrollView>

      <StickyBookingBar
        label={hasRooms ? 'Select rooms & continue' : 'Check availability & continue'}
        onPress={goRooms}
        disabled={!datesValid}
        contextLabel={
          datesValid
            ? `${formatDisplayDate(checkIn!)} → ${formatDisplayDate(checkOut!)} · ${nights} night${nights === 1 ? '' : 's'}`
            : 'Select check-in and check-out dates'
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  loadingWrap: { flex: 1 },
  loadingBody: { padding: Spacing.lg },
  skelGap: { marginTop: Spacing.sm },
  errorWrap: { flex: 1, justifyContent: 'center' },
  scrollContent: { paddingBottom: Spacing.xxl },
  backWrap: { position: 'absolute', top: Spacing.md, left: Spacing.lg, zIndex: 2 },
  body: { padding: Spacing.lg, gap: Spacing.xl },
  titleBlock: { gap: Spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  title: { flex: 1 },
  kindBadge: {
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    marginTop: 4,
  },
  kindBadgeText: { fontWeight: '600' },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xxs },
  locationText: { flex: 1 },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.warningBackground,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  ratingText: { fontWeight: '600', color: Colors.warning },
  priceLine: { marginTop: Spacing.xxs },
  priceValue: { fontWeight: '700' },
  fixtureBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.warningBackground,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  fixtureText: { flex: 1 },
  section: { gap: Spacing.sm },
  availabilityCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  staySummary: { marginTop: Spacing.sm, textAlign: 'center' },
  roomsList: { gap: Spacing.md },
  wholePropertyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  wholeBody: { flex: 1, gap: 2 },
  relatedList: { gap: Spacing.md },
});
