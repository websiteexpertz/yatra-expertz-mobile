import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BookingPriceSummary, StaySummaryCard } from '@/components/accommodation/BookingPriceSummary';
import { RoomCard } from '@/components/accommodation/RoomCard';
import { StickyBookingBar } from '@/components/accommodation/StickyBookingBar';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { useBookingDraft } from '@/context/BookingContext';
import { estimateStayTotal, fetchAvailability } from '@/services/accommodationApi';
import { formatNightCount, nightsBetween } from '@/utils/dates';
import { Colors, Radius, Spacing } from '@/constants/theme';

const WHOLE_PROPERTY_ROOM_ID = '__property__';

/**
 * Room-selection step. Quantities are validated against the static room
 * inventory and — on Continue — re-checked against the server availability
 * endpoint for the selected date range before advancing.
 */
export default function BookingRoomsScreen() {
  const { draft, setRoomSelections } = useBookingDraft();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nights =
    draft?.search.checkIn && draft?.search.checkOut
      ? nightsBetween(draft.search.checkIn, draft.search.checkOut)
      : 0;

  const rooms = draft?.property.rooms ?? [];
  const isWholeProperty = rooms.length === 0;
  const selections = useMemo(() => draft?.roomSelections ?? [], [draft?.roomSelections]);

  const countFor = (roomId: string) => selections.find((s) => s.roomId === roomId)?.roomCount ?? 0;

  const update = (roomId: string, delta: number, max?: number) => {
    if (!draft) return;
    const current = countFor(roomId);
    const next = Math.max(0, Math.min(max ?? 10, current + delta));
    const rest = selections.filter((s) => s.roomId !== roomId);
    setRoomSelections(next > 0 ? [...rest, { roomId, roomCount: next }] : rest);
    setError(null);
  };

  // Guest-capacity pre-check against configured maxGuests.
  const totalGuests = (draft?.search.adults ?? 0) + (draft?.search.children ?? 0);
  const capacity = useMemo(() => {
    if (!draft) return 0;
    return selections.reduce((sum, sel) => {
      if (isWholeProperty || sel.roomId === WHOLE_PROPERTY_ROOM_ID) {
        return sum + (draft.property.maxGuests ?? draft.property.rooms?.[0]?.maxGuests ?? 0);
      }
      const room = draft.property.rooms?.find((r) => r.id === sel.roomId);
      return sum + (room?.maxGuests ?? 0) * sel.roomCount;
    }, 0);
  }, [draft, selections, isWholeProperty]);

  const estimate = useMemo(() => {
    if (!draft || nights <= 0) return 0;
    return selections.reduce((sum, sel) => {
      if (sel.roomId === WHOLE_PROPERTY_ROOM_ID) {
        const rate = draft.property.rooms?.[0]?.price || draft.property.price;
        return sum + estimateStayTotal(rate, nights, sel.roomCount);
      }
      const room = draft.property.rooms?.find((r) => r.id === sel.roomId);
      return sum + estimateStayTotal(room?.price ?? 0, nights, sel.roomCount);
    }, 0);
  }, [draft, selections, nights]);

  const handleContinue = async () => {
    if (!draft || selections.length === 0) return;
    setChecking(true);
    setError(null);
    try {
      // Server-side availability re-check for every selected room category.
      for (const sel of selections) {
        const roomId = sel.roomId === WHOLE_PROPERTY_ROOM_ID ? undefined : sel.roomId;
        const avail = await fetchAvailability(draft.property.kind, draft.property.id, roomId);
        if (avail.status !== 'ok') {
          setError('Availability could not be verified right now. Please try again.');
          return;
        }
        const range = avail.bookedDates.filter(
          (d) => draft.search.checkIn! <= d && d < draft.search.checkOut!
        );
        if (range.length > 0) {
          setError('Selected dates are no longer available for one or more rooms. Please choose different dates.');
          return;
        }
        const roomInfo = avail.rooms.find((r) => r.id === sel.roomId);
        const units = roomInfo?.availability ?? avail.totalInventory;
        if (sel.roomCount > units) {
          setError('The selected number of rooms is no longer available.');
          return;
        }
      }
      router.push('/booking/guests');
    } catch {
      setError('Availability could not be verified. Check your connection and try again.');
    } finally {
      setChecking(false);
    }
  };

  if (!draft) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Select rooms" showBack />
        <EmptyState
          icon="searchOff"
          title="No booking in progress"
          message="Choose a property and dates first."
          actionLabel="Back to Home"
          onAction={() => router.replace('/')}
        />
      </ScreenContainer>
    );
  }

  const roomSummary = isWholeProperty
    ? 'Entire property'
    : selections
        .map((s) => {
          const room = rooms.find((r) => r.id === s.roomId);
          return `${s.roomCount}× ${room?.name ?? s.roomId}`;
        })
        .join(', ');

  return (
    <ScreenContainer scroll={false} padded={false} edges={['left', 'right', 'bottom']}>
      <PageHeader title="Select rooms" subtitle={draft.property.name} showBack />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <StaySummaryCard
          propertyName={draft.property.name}
          location={draft.property.location}
          checkIn={draft.search.checkIn}
          checkOut={draft.search.checkOut}
          nights={nights}
          roomSummary={roomSummary || undefined}
          guestSummary={`${totalGuests} guest${totalGuests === 1 ? '' : 's'}`}
        />

        {draft.search.checkIn && draft.search.checkOut ? (
          <AppText variant="caption" color="textSecondary" style={styles.stayLine}>
            {draft.search.checkIn} → {draft.search.checkOut} · {formatNightCount(nights)}
          </AppText>
        ) : null}

        {isWholeProperty ? (
          <RoomCard
            room={{
              id: WHOLE_PROPERTY_ROOM_ID,
              name: 'Entire property',
              price: draft.property.rooms?.[0]?.price || draft.property.price,
              availability: draft.property.rooms?.[0]?.availability ?? draft.property.maxGuests,
              maxGuests: draft.property.maxGuests,
              amenities: [],
              images: [],
            }}
            nights={nights > 0 ? nights : undefined}
            selectedCount={countFor(WHOLE_PROPERTY_ROOM_ID)}
            maxSelectable={1}
            onIncrement={() => update(WHOLE_PROPERTY_ROOM_ID, 1, 1)}
            onDecrement={() => update(WHOLE_PROPERTY_ROOM_ID, -1, 1)}
          />
        ) : (
          <View style={styles.roomsList}>
            {rooms.map((room) => (
              <RoomCard
                key={room.id}
                room={room}
                nights={nights > 0 ? nights : undefined}
                selectedCount={countFor(room.id)}
                maxSelectable={room.availability ?? 10}
                onIncrement={() => update(room.id, 1, Math.min(room.availability ?? 10, 10))}
                onDecrement={() => update(room.id, -1)}
              />
            ))}
          </View>
        )}

        {capacity > 0 && totalGuests > capacity ? (
          <View style={styles.warnCard}>
            <AppIcon name="warning" size={15} color={Colors.warning} />
            <AppText variant="caption" color="warning" style={styles.warnText}>
              This selection supports up to {capacity} guests — you have {totalGuests}.
            </AppText>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorCard}>
            <AppIcon name="error" size={15} color={Colors.error} />
            <AppText variant="caption" color="error" style={styles.warnText}>{error}</AppText>
          </View>
        ) : null}

        <BookingPriceSummary estimateTotal={estimate} estimateLabel="Estimated stay total" />
        <View style={{ height: 100 }} />
      </ScrollView>

      <StickyBookingBar
        label={checking ? 'Checking availability…' : 'Continue to guests'}
        onPress={handleContinue}
        disabled={selections.length === 0 || checking || totalGuests > (capacity || Infinity)}
        loading={checking}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.lg },
  stayLine: { marginTop: -Spacing.sm },
  roomsList: { gap: Spacing.md },
  warnCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.warningBackground,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.errorBackground,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  warnText: { flex: 1 },
});
