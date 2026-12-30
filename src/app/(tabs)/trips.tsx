import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterChip } from '@/components/ui/FilterChip';
import { LoadingState } from '@/components/ui/LoadingState';
import { SearchBar } from '@/components/ui/SearchBar';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { TripRecordCard } from '@/components/trips/TripRecordCard';
import { TripStatusBadge } from '@/components/trips/TripStatusBadge';
import { TravelGate } from '@/components/travel/TravelGate';
import { useAuth } from '@/context/AuthContext';
import { isTripsApiEnabled, tripsPageSize } from '@/config/environment';
import { fetchMyTrips, fetchNextTripPage, type TripFeed } from '@/services/tripsApi';
import {
  fetchNextPaymentsPage,
  fetchTransactionsFeed,
  type TransactionsFeed,
} from '@/services/transactionsApi';
import { cleanupTripDocumentCache } from '@/services/tripDocumentsApi';
import type { TripRecord, TripRecordKind, TripTransaction } from '@/types/trips';
import { anyTripPageHasMore } from '@/utils/tripFeed';
import { createRequestGuard } from '@/utils/requestGuard';
import { transactionDisplayStatus, tripTimeBucket } from '@/utils/tripStatus';
import { Colors, Radius, Spacing } from '@/constants/theme';

type KindFilter = 'all' | TripRecordKind;
type TimeFilter = 'all' | 'upcoming' | 'past';
type SortMode = 'newest' | 'oldest';

const KIND_FILTERS: { key: KindFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'booking', label: 'Bookings' },
  { key: 'request', label: 'Requests' },
  { key: 'enquiry', label: 'Enquiries' },
];

function matchesSearch(record: TripRecord, q: string): boolean {
  if (!q) return true;
  const hay = [record.title, record.subtitle, record.reference, record.destination, record.journeySummary]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(q);
}

function tripDate(record: TripRecord): string {
  return record.journeyDate ?? record.createdAt ?? '';
}

function PaymentRow({ tx }: { tx: TripTransaction }) {
  const displayStatus = transactionDisplayStatus(tx.status || tx.paymentStatus);
  const amount = tx.paidAmount ?? tx.amount;
  const date = tx.date ?? tx.createdAt;
  return (
    <AppCard padding="sm" style={styles.paymentCard}>
      <View style={styles.paymentRow}>
        <View style={styles.paymentIcon}>
          <AppIcon name="receipt" size={16} color={Colors.primary} />
        </View>
        <View style={styles.paymentText}>
          <AppText variant="bodySecondary" color="textPrimary" numberOfLines={1}>
            {tx.propertyName ?? tx.bookingReference ?? tx.type ?? 'Payment'}
          </AppText>
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {[tx.paymentMethod, tx.gateway, tx.transactionId ? `Ref ${tx.transactionId}` : null, date ? new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : null]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
        </View>
        <View style={styles.paymentRight}>
          {amount !== undefined && amount > 0 ? (
            <AppText variant="bodySecondary" color="textPrimary" style={styles.price}>
              {new Intl.NumberFormat('en-IN', { style: 'currency', currency: tx.currency || 'INR', maximumFractionDigits: 0 }).format(amount)}
            </AppText>
          ) : null}
          <TripStatusBadge status={displayStatus} />
        </View>
      </View>
    </AppCard>
  );
}

export default function TripsScreen() {
  const { status, user } = useAuth();
  const authenticated = status === 'authenticated';
  const tripsEnabled = isTripsApiEnabled();

  if (!authenticated) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="My Trips" subtitle="Your bookings, trips, enquiries and payments" />
        <EmptyState
          icon="trips"
          title="Sign in to view your trips"
          message="Your bookings, requests, enquiries and payment history are linked to your Yatra Expertz account."
          actionLabel="Sign In"
          onAction={() => router.push('/login?next=/trips')}
        />
      </ScreenContainer>
    );
  }
  if (!tripsEnabled) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="My Trips" subtitle="Your bookings, trips, enquiries and payments" />
        <TravelGate enabled={false} moduleLabel="Trip history">
          {null}
        </TravelGate>
      </ScreenContainer>
    );
  }
  // Keyed by account: switching accounts remounts this subtree, which drops
  // all account-scoped state and aborts in-flight requests via the effect
  // cleanup below — the previous traveller's data can never bleed through.
  return <TripsData key={user?.id ?? 'unknown-account'} />;
}

function TripsData() {
  // ?section=payments focuses the payment-history section directly (used by
  // the Profile "Payments" quick action); default shows the full feed.
  const { section } = useLocalSearchParams<{ section?: string }>();
  const paymentsFocus = section === 'payments';
  const [feed, setFeed] = useState<TripFeed | null>(null);
  const [txns, setTxns] = useState<TransactionsFeed | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');

  // Guards against overlapping requests and stale async responses:
  // every load aborts the previous one; late responses are discarded.
  const guardRef = useRef(createRequestGuard());

  const load = useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    const session = guardRef.current.begin();
    const stale = session.stale;

    if (mode === 'initial') {
      setLoading(true);
      setLoadError(false);
    } else {
      setRefreshing(true);
    }
    setLoadingMore(false);
    try {
      const [f, t] = await Promise.all([
        fetchMyTrips(session.signal),
        fetchTransactionsFeed({ page: 1, limit: tripsPageSize() }, session.signal),
      ]);
      if (stale()) return;
      setFeed(f);
      setTxns(t);
      if (mode === 'initial') setLoadError(false);
    } catch {
      if (stale()) return;
      if (mode === 'initial') {
        setLoadError(true);
      }
      // Refresh failures keep the existing feed visible — pull again to retry.
    } finally {
      if (!stale()) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  // Mount: sweep leftover trip-document PDFs from any previous session,
  // then load page 1. Unmount (sign-out or account switch via `key`) aborts
  // every in-flight request — stale responses are discarded by `stale()`.
  useEffect(() => {
    const guard = guardRef.current;
    void cleanupTripDocumentCache();
    const kickoff = Promise.resolve().then(() => load('initial'));
    void kickoff;
    return () => {
      guard.invalidate();
    };
  }, [load]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !feed) return;
    const tripsHasMore = anyTripPageHasMore(feed.pages);
    const paymentsHasMore = txns ? txns.paymentsPage < txns.paymentsPages : false;
    if (!tripsHasMore && !paymentsHasMore) return;
    const session = guardRef.current.begin();
    setLoadingMore(true);
    try {
      const [f, t] = await Promise.all([
        tripsHasMore ? fetchNextTripPage(feed, session.signal) : Promise.resolve(feed),
        paymentsHasMore && txns ? fetchNextPaymentsPage(txns, session.signal) : Promise.resolve(txns),
      ]);
      if (session.stale()) return;
      setFeed(f);
      if (t) setTxns(t);
    } catch {
      // Leave state untouched — the Load More button remains for retry.
    } finally {
      if (!session.stale()) {
        setLoadingMore(false);
      }
    }
  }, [feed, txns, loadingMore]);

  const filtered = useMemo(() => {
    const records = feed?.records ?? [];
    const q = query.trim().toLowerCase();
    let list = records.filter((r) => matchesSearch(r, q));
    if (kindFilter !== 'all') list = list.filter((r) => r.kind === kindFilter);
    if (timeFilter !== 'all') {
      list = list.filter((r) => tripTimeBucket(r) === timeFilter);
    }
    list = [...list].sort((a, b) => {
      const cmp = tripDate(b).localeCompare(tripDate(a));
      return sortMode === 'newest' ? cmp : -cmp;
    });
    return list;
  }, [feed, query, kindFilter, timeFilter, sortMode]);

  const counts = useMemo(() => {
    const records = feed?.records ?? [];
    return {
      bookings: records.filter((r) => r.kind === 'booking').length,
      requests: records.filter((r) => r.kind === 'request').length,
      enquiries: records.filter((r) => r.kind === 'enquiry').length,
      payments: txns?.payments.length ?? 0,
    };
  }, [feed, txns]);

  /** Server-reported totals where known; null entries mean "unknown". */
  const totals = useMemo(() => {
    const p = feed?.pages;
    const tripsBounded = p?.enquiries.totalBounded === true;
    const tripTotal =
      p && p.bookings.total !== null && p.cabBookings.total !== null && p.enquiries.total !== null
        ? p.bookings.total + p.cabBookings.total + p.enquiries.total
        : null;
    return { trips: tripTotal, tripsBounded, payments: txns?.paymentsTotal ?? null };
  }, [feed, txns]);

  const partialFailure =
    feed && (feed.sources.bookings === 'error' || feed.sources.cabBookings === 'error' || feed.sources.enquiries === 'error');

  const paymentsHasMore = txns ? txns.paymentsPage < txns.paymentsPages : false;
  const showLoadMore =
    (feed ? anyTripPageHasMore(feed.pages) : false) || paymentsHasMore;

  return (
    <ScreenContainer
      scroll
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void load('refresh')}
          tintColor={Colors.primary}
          colors={[Colors.primary]}
        />
      }
    >
      <PageHeader
        title={paymentsFocus ? 'Payments' : 'My Trips'}
        subtitle={paymentsFocus ? 'Your payment history and transactions' : 'Your bookings, trips, enquiries and payments'}
      />

      {loading && feed === null ? (
        <LoadingState label="Loading your trips…" />
      ) : loadError && feed === null ? (
        <ErrorState title="Couldn't load your trips" message="Check your connection and try again." onRetry={() => void load('initial')} />
      ) : (
        <View style={styles.content}>
          {/* Summary */}
          <View style={styles.summaryRow}>
            <SummaryChip label="Bookings" value={counts.bookings} icon="ticket" />
            <SummaryChip label="Requests" value={counts.requests} icon="cabs" />
            <SummaryChip label="Enquiries" value={counts.enquiries} icon="mail" />
            <SummaryChip label="Payments" value={counts.payments} total={totals.payments} icon="receipt" />
          </View>
          {totals.trips !== null ? (
            <AppText variant="caption" color="textMuted" style={styles.countNote}>
              Showing {feed?.records.length ?? 0} of {totals.trips}
              {totals.tripsBounded ? '+' : ''} trip records
              {totals.tripsBounded ? ' (enquiry history may be truncated)' : ''}
              {totals.payments !== null ? ` · ${counts.payments} of ${totals.payments} payments loaded` : ''}
            </AppText>
          ) : null}

          {partialFailure ? (
            <AppText variant="caption" color="warning" style={styles.partialNote}>
              Some trip sources could not be loaded. Pull down to retry.
            </AppText>
          ) : null}

          {/* Search + filters + trip records (hidden in payments focus) */}
          {!paymentsFocus ? (
            <>
              <SearchBar
                placeholder="Search trips, references, destinations…"
                value={query}
                onChangeText={setQuery}
                accessibilityLabel="Search trips"
              />
              <View style={styles.chipRow}>
                {KIND_FILTERS.map((f) => (
                  <FilterChip key={f.key} label={f.label} selected={kindFilter === f.key} onPress={() => setKindFilter(f.key)} />
                ))}
              </View>
              <View style={styles.chipRow}>
                <FilterChip label="All time" selected={timeFilter === 'all'} onPress={() => setTimeFilter('all')} />
                <FilterChip label="Upcoming" selected={timeFilter === 'upcoming'} onPress={() => setTimeFilter('upcoming')} />
                <FilterChip label="Past" selected={timeFilter === 'past'} onPress={() => setTimeFilter('past')} />
                <FilterChip
                  label={sortMode === 'newest' ? 'Newest first' : 'Oldest first'}
                  icon="sort"
                  selected={false}
                  onPress={() => setSortMode((m) => (m === 'newest' ? 'oldest' : 'newest'))}
                />
              </View>

              {/* Trip records */}
              {filtered.length === 0 ? (
                <EmptyState
                  icon="trips"
                  title={recordsEmpty(feed) ? 'No trips yet' : 'No matching trips'}
                  message={
                    recordsEmpty(feed)
                      ? 'When you book a stay, cab or send an enquiry, it will appear here.'
                      : 'Try a different search or filter.'
                  }
                  actionLabel={recordsEmpty(feed) ? 'Explore destinations' : undefined}
                  onAction={recordsEmpty(feed) ? () => router.push('/explore') : undefined}
                />
              ) : (
                <View style={styles.list}>
                  <AppText variant="sectionHeading">Trips & bookings</AppText>
                  {filtered.map((record) => (
                    <TripRecordCard
                      key={record.key}
                      record={record}
                      onPress={() => router.push({ pathname: '/trip/[key]', params: { key: record.key } })}
                    />
                  ))}
                </View>
              )}

              {showLoadMore ? (
                <AppButton
                  title={loadingMore ? 'Loading…' : 'Load more'}
                  variant="outline"
                  onPress={() => void loadMore()}
                  disabled={loadingMore}
                />
              ) : null}
              {!showLoadMore && (feed?.records.length ?? 0) > 0 && totals.trips !== null ? (
                <AppText variant="caption" color="textMuted" style={styles.endNote}>
                  End of trip history.
                </AppText>
              ) : null}
            </>
          ) : null}

          {/* Payments & ledger */}
          {paymentsFocus || (txns?.payments.length ?? 0) > 0 || (txns?.transactions.length ?? 0) > 0 ? (
            <View style={styles.list}>
              <AppText variant="sectionHeading">Payments & transactions</AppText>
              {(txns?.payments.length ?? 0) === 0 && (txns?.transactions.length ?? 0) === 0 ? (
                <EmptyState
                  icon="receipt"
                  title="No payments yet"
                  message="Payments and transaction records will appear here once they exist."
                />
              ) : (
                [...(txns?.payments ?? []), ...(txns?.transactions ?? [])]
                  .sort((a, b) => String(b.date ?? b.createdAt ?? '').localeCompare(String(a.date ?? a.createdAt ?? '')))
                  .map((tx) => (
                    <PaymentRow key={tx.key} tx={tx} />
                  ))
              )}
              {paymentsHasMore ? (
                <AppText variant="caption" color="textMuted">
                  Showing {txns!.payments.length} of {txns!.paymentsTotal} payments — use Load more above for older entries.
                </AppText>
              ) : null}
            </View>
          ) : null}

          <AppText variant="caption" color="textMuted" style={styles.note}>
            Enquiries are requests — they appear here until our travel team confirms them. Trip
            history is read-only; contact support for cancellations or refunds.
          </AppText>
        </View>
      )}
    </ScreenContainer>
  );
}

function recordsEmpty(feed: TripFeed | null): boolean {
  return (feed?.records.length ?? 0) === 0;
}

function SummaryChip({
  label,
  value,
  total,
  icon,
}: {
  label: string;
  value: number;
  total?: number | null;
  icon: 'ticket' | 'cabs' | 'mail' | 'receipt';
}) {
  return (
    <View style={styles.summaryChip}>
      <AppIcon name={icon} size={14} color={Colors.primary} />
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
      <AppText variant="cardTitle" color="textPrimary">
        {total != null ? `${value}/${total}` : value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: Spacing.md, paddingTop: Spacing.lg },
  summaryRow: { flexDirection: 'row', gap: Spacing.sm },
  summaryChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: Spacing.sm,
  },
  countNote: { textAlign: 'center' },
  partialNote: { textAlign: 'center' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  list: { gap: Spacing.md },
  paymentCard: { gap: 0 },
  paymentRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  paymentIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentText: { flex: 1, gap: 2 },
  paymentRight: { alignItems: 'flex-end', gap: 4 },
  price: { fontWeight: '600' },
  endNote: { textAlign: 'center' },
  note: { textAlign: 'center', paddingBottom: Spacing.lg },
});
