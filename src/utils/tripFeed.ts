import type { TripRecord, TripTransaction } from '@/types/trips';

/**
 * Pure helpers for paginated My Trips feeds — kept dependency-free so they
 * are unit-testable without React Native.
 */

export type TripPageState = {
  /** Next page number to request (1-based). */
  nextPage: number;
  pageSize: number;
  /** Server-reported total when known; null when the endpoint cannot say. */
  total: number | null;
  /**
   * True when the server's bounded scan means `total` is a lower bound,
   * not the complete account history (enquiries only).
   */
  totalBounded?: boolean;
  hasMore: boolean;
};

export type TripFeedPages = {
  bookings: TripPageState;
  cabBookings: TripPageState;
  enquiries: TripPageState;
};

export function initialTripPages(pageSize = 20): TripFeedPages {
  const p = (): TripPageState => ({ nextPage: 1, pageSize, total: null, hasMore: true });
  return { bookings: p(), cabBookings: p(), enquiries: p() };
}

/**
 * Advance a page state after successfully fetching `pageFetched`.
 * `fetchedCount` is the number of records returned on that page; `total` is
 * the server-reported total for the source (null when unknown).
 */
export function advancePage(
  state: TripPageState,
  pageFetched: number,
  fetchedCount: number,
  total: number | null
): TripPageState {
  const knownTotal = total ?? state.total;
  const recordsSoFar = (pageFetched - 1) * state.pageSize + fetchedCount;
  const hasMore =
    fetchedCount > 0 &&
    (knownTotal !== null ? recordsSoFar < knownTotal : fetchedCount === state.pageSize);
  return { nextPage: pageFetched + 1, pageSize: state.pageSize, total: knownTotal, hasMore };
}

/** Merge a newly fetched page into existing records, deduped by key. */
export function mergeUniqueTripRecords(existing: TripRecord[], incoming: TripRecord[]): TripRecord[] {
  if (incoming.length === 0) return existing;
  const seen = new Set(existing.map((r) => r.key));
  const fresh = incoming.filter((r) => !seen.has(r.key));
  return fresh.length ? [...existing, ...fresh] : existing;
}

export function anyTripPageHasMore(pages: TripFeedPages): boolean {
  return pages.bookings.hasMore || pages.cabBookings.hasMore || pages.enquiries.hasMore;
}

/**
 * Remove ledger rows that duplicate an already-listed payment — ONLY when
 * an authoritative payment/transaction identifier matches: a shared
 * `transactionId` or `orderId`. Sharing a booking id, booking reference or
 * amount is NOT sufficient: separate payment attempts, partial payments and
 * refunds legitimately share those, and must never be suppressed.
 */
export function dedupeAgainstPayments(
  transactions: TripTransaction[],
  payments: TripTransaction[]
): TripTransaction[] {
  const payTxnIds = new Set(payments.map((p) => p.transactionId).filter(Boolean));
  const payOrderIds = new Set(payments.map((p) => p.orderId).filter(Boolean));
  return transactions.filter((t) => {
    if (t.transactionId && payTxnIds.has(t.transactionId)) return false;
    if (t.orderId && payOrderIds.has(t.orderId)) return false;
    return true;
  });
}
