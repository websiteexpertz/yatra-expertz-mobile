import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { SearchBar } from '@/components/ui/SearchBar';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { TravelGate } from '@/components/travel/TravelGate';
import { useAuth } from '@/context/AuthContext';
import { isSupportApiEnabled, isTripsApiEnabled } from '@/config/environment';
import { fetchMyTrips, fetchNextTripPage, type TripFeed } from '@/services/tripsApi';
import type { TripRecord } from '@/types/trips';
import { anyTripPageHasMore } from '@/utils/tripFeed';
import { createRequestGuard } from '@/utils/requestGuard';
import { tripStatusLabel } from '@/utils/tripStatus';
import { Colors, Radius, Spacing } from '@/constants/theme';
import type { SupportBookingOption, SupportRelatedKind } from '@/types/support';

const supportEnabled = isSupportApiEnabled();
const tripsEnabled = isTripsApiEnabled();

function toOption(record: TripRecord): SupportBookingOption | null {
  const reference = record.reference?.trim();
  if (!reference) return null;
  const kind: SupportRelatedKind =
    record.source === 'cabBooking' ? 'cab' : record.source === 'enquiry' ? 'enquiry' : 'booking';
  return {
    key: record.key,
    kind,
    reference,
    title: record.title,
    subtitle: record.subtitle ?? record.journeySummary ?? '',
    statusLabel: tripStatusLabel(record.displayStatus, record.kind),
  };
}

export default function SelectBookingScreen() {
  const { status, user } = useAuth();

  if (!supportEnabled) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Select a booking" />
        <TravelGate enabled={false} moduleLabel="Support services">
          {null}
        </TravelGate>
      </ScreenContainer>
    );
  }
  if (status !== 'authenticated') {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Select a booking" subtitle="Link a booking to your support request" />
        <EmptyState
          icon="trips"
          title="Sign in to view your bookings"
          message="Booking assistance uses your My Trips history, which requires a signed-in account."
          actionLabel="Sign In"
          onAction={() => router.push('/login?next=/support/bookings')}
        />
      </ScreenContainer>
    );
  }
  if (!tripsEnabled) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Select a booking" />
        <TravelGate enabled={false} moduleLabel="Trip history">
          {null}
        </TravelGate>
      </ScreenContainer>
    );
  }
  // Keyed by account — account switches remount and drop all state.
  return <BookingPicker key={user?.id ?? 'unknown'} />;
}

function BookingPicker() {
  const [feed, setFeed] = useState<TripFeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState('');
  const guardRef = useRef(createRequestGuard());

  const load = useCallback(async (mode: 'initial' | 'more' = 'initial') => {
    const session = guardRef.current.begin();
    const stale = session.stale;
    if (mode === 'initial') {
      setLoading(true);
      setError(false);
    } else {
      setLoadingMore(true);
    }
    try {
      const next =
        mode === 'more' && feed ? await fetchNextTripPage(feed, session.signal) : await fetchMyTrips(session.signal);
      if (stale()) return;
      setFeed(next);
    } catch {
      if (!stale()) setError(mode === 'initial');
    } finally {
      if (!stale()) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [feed]);

  useEffect(() => {
    const guard = guardRef.current;
    const kickoff = Promise.resolve().then(() => load('initial'));
    void kickoff;
    return () => guard.invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (feed?.records ?? [])
      .map(toOption)
      .filter((o): o is SupportBookingOption => o !== null)
      .filter(
        (o) =>
          !q ||
          `${o.title} ${o.subtitle} ${o.reference} ${o.statusLabel}`.toLowerCase().includes(q)
      );
  }, [feed, query]);

  const hasMore = feed ? anyTripPageHasMore(feed.pages) : false;

  const select = (opt: SupportBookingOption) => {
    router.push({
      pathname: '/support/create-request',
      params: {
        bookingRef: opt.reference,
        bookingTitle: opt.title,
        bookingKind: opt.kind,
        bookingStatus: opt.statusLabel,
      },
    });
  };

  return (
    <ScreenContainer scroll>
      <PageHeader
        title="Select a booking"
        subtitle="Choose the booking, request or enquiry this support request relates to"
      />

      <View style={styles.searchWrap}>
        <SearchBar placeholder="Search bookings…" value={query} onChangeText={setQuery} accessibilityLabel="Search bookings" />
      </View>

      {loading ? (
        <LoadingState label="Loading your bookings…" />
      ) : error && !feed ? (
        <ErrorState title="Couldn't load bookings" message="Check your connection and try again." onRetry={() => void load('initial')} />
      ) : options.length === 0 ? (
        <EmptyState
          icon="inbox"
          title={query.trim() ? 'No matching bookings' : 'No bookings yet'}
          message={
            query.trim()
              ? 'Try a different search — or continue without linking a booking.'
              : 'You have no bookings or enquiries to link. You can still raise a general support request.'
          }
          actionLabel="Continue without booking"
          onAction={() => router.push('/support/create-request')}
        />
      ) : (
        <>
          <AppText variant="caption" color="textMuted" style={styles.countNote}>
            Showing {options.length} record{options.length === 1 ? '' : 's'}
            {feed?.pages.enquiries.totalBounded ? ' (enquiry history may be truncated)' : ''}
          </AppText>
          <View style={styles.list}>
            {options.map((opt) => (
              <Pressable
                key={opt.key}
                accessibilityRole="button"
                accessibilityLabel={`${opt.title}, ${opt.reference}`}
                onPress={() => select(opt)}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <View style={styles.iconBubble}>
                  <AppIcon
                    name={opt.kind === 'cab' ? 'cabs' : opt.kind === 'enquiry' ? 'mail' : 'ticket'}
                    size={18}
                    color={Colors.primary}
                  />
                </View>
                <View style={styles.rowText}>
                  <AppText variant="body" numberOfLines={1} style={styles.rowTitle}>
                    {opt.title}
                  </AppText>
                  <AppText variant="caption" color="textMuted" numberOfLines={1}>
                    {opt.reference}
                    {opt.subtitle ? ` · ${opt.subtitle}` : ''}
                  </AppText>
                </View>
                <View style={styles.rowRight}>
                  <AppText variant="caption" color="textSecondary">
                    {opt.statusLabel}
                  </AppText>
                  <AppIcon name="chevronRight" size={16} color={Colors.textMuted} />
                </View>
              </Pressable>
            ))}
          </View>
          {hasMore ? (
            <AppButton
              title={loadingMore ? 'Loading…' : 'Load more bookings'}
              variant="outline"
              size="small"
              loading={loadingMore}
              onPress={() => void load('more')}
              style={styles.loadMore}
            />
          ) : null}
          <AppButton
            title="Continue without linking a booking"
            variant="text"
            size="small"
            onPress={() => router.push('/support/create-request')}
            style={styles.skip}
          />
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  searchWrap: { marginTop: Spacing.lg },
  countNote: { marginTop: Spacing.sm },
  list: { marginTop: Spacing.sm, gap: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  rowPressed: { opacity: 0.75 },
  iconBubble: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1 },
  rowTitle: { color: Colors.textPrimary, fontWeight: '600' },
  rowRight: { alignItems: 'flex-end', gap: Spacing.xs },
  loadMore: { marginTop: Spacing.md, alignSelf: 'center' },
  skip: { marginTop: Spacing.sm, alignSelf: 'center' },
});
