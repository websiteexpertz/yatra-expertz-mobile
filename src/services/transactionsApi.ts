import { isTripsApiEnabled, tripsPageSize } from '@/config/environment';
import { travelRequest, asString, asNumber } from '@/services/travelHttp';
import type { TripTransaction } from '@/types/trips';
import { dedupeAgainstPayments } from '@/utils/tripFeed';

/**
 * Phase 11 — transactions & payment history (read-only).
 *
 *   GET /api/traveller/payments?status=&search=&page=&limit=
 *     → normalized payment rows derived from bookings + cashfree_payments
 *   GET /api/user/transactions
 *     → raw transactions collection rows for the traveller
 *
 * Both are ownership-scoped server-side. No refunds/cancellations are
 * initiated — display only.
 */

const TRIPS_ENABLED = isTripsApiEnabled();

export type TransactionsFeed = {
  payments: TripTransaction[];
  transactions: TripTransaction[];
  paymentsError: boolean;
  transactionsError: boolean;
  paymentsPage: number;
  paymentsTotal: number;
  paymentsPages: number;
};

async function safe<T>(p: Promise<T>): Promise<{ ok: true; value: T } | { ok: false }> {
  try {
    return { ok: true, value: await p };
  } catch {
    return { ok: false };
  }
}

function normalizePayment(raw: unknown, index: number): TripTransaction | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const key = asString(p.key) || `payment-${index}`;
  return {
    key,
    bookingId: asString(p.bookingId) || null,
    orderId: asString(p.orderId) || null,
    transactionId: asString(p.transactionId) || undefined,
    bookingReference: asString(p.bookingReference) || null,
    propertyName: asString(p.propertyName) || undefined,
    type: asString(p.type) || undefined,
    amount: asNumber(p.amount),
    paidAmount: asNumber(p.paidAmount),
    currency: asString(p.currency) || 'INR',
    paymentMethod: asString(p.paymentMethod) || undefined,
    status: asString(p.status) || undefined,
    paymentStatus: asString(p.paymentStatus) || undefined,
    refundStatus: asString(p.refundStatus) || null,
    gateway: asString(p.gateway) || undefined,
    date: asString(p.date) || undefined,
    createdAt: asString(p.createdAt) || undefined,
    checkIn: asString(p.checkIn) || null,
    checkOut: asString(p.checkOut) || null,
  };
}

/** GET /api/traveller/payments — payment history (paginated server-side). */
export async function fetchPaymentHistory(
  opts: { status?: string; search?: string; page?: number; limit?: number } = {},
  signal?: AbortSignal
): Promise<{ payments: TripTransaction[]; total: number; pages: number }> {
  const params = new URLSearchParams();
  if (opts.status) params.set('status', opts.status);
  if (opts.search) params.set('search', opts.search);
  if (opts.page) params.set('page', String(opts.page));
  if (opts.limit) params.set('limit', String(opts.limit));
  const qs = params.toString();
  const data = await travelRequest<Record<string, unknown>>(
    TRIPS_ENABLED,
    'GET',
    `/api/traveller/payments${qs ? `?${qs}` : ''}`,
    undefined,
    undefined,
    signal
  );
  const list = Array.isArray(data.payments) ? data.payments : [];
  const pagination = (data.pagination ?? {}) as Record<string, unknown>;
  return {
    payments: list.map(normalizePayment).filter((p): p is TripTransaction => p !== null),
    total: asNumber(pagination.total) ?? list.length,
    pages: asNumber(pagination.pages) ?? 1,
  };
}

/** GET /api/user/transactions — raw transaction ledger rows. */
export async function fetchUserTransactions(signal?: AbortSignal): Promise<TripTransaction[]> {
  const data = await travelRequest<unknown>(
    TRIPS_ENABLED,
    'GET',
    '/api/user/transactions',
    undefined,
    undefined,
    signal
  );
  const list = Array.isArray(data) ? data : Array.isArray((data as Record<string, unknown>)?.transactions) ? ((data as Record<string, unknown>).transactions as unknown[]) : [];
  return list
    .map((t, i): TripTransaction | null => {
      if (!t || typeof t !== 'object') return null;
      const r = t as Record<string, unknown>;
      const id = asString(r._id ?? r.id ?? r.transactionId);
      if (!id) return null;
      return {
        key: `txn:${id}`,
        transactionId: id,
        bookingId: asString(r.bookingId) || null,
        orderId: asString(r.orderId) || null,
        bookingReference: asString(r.bookingReference) || null,
        propertyName: asString(r.propertyName ?? r.description) || undefined,
        type: asString(r.type ?? r.transactionType) || undefined,
        amount: asNumber(r.amount),
        paidAmount: asNumber(r.paidAmount ?? r.amount),
        currency: asString(r.currency) || 'INR',
        paymentMethod: asString(r.paymentMethod ?? r.method) || undefined,
        status: asString(r.status) || undefined,
        paymentStatus: asString(r.paymentStatus) || undefined,
        refundStatus: asString(r.refundStatus) || null,
        gateway: asString(r.gateway) || undefined,
        date: asString(r.date ?? r.createdAt) || undefined,
        createdAt: asString(r.createdAt) || undefined,
      };
    })
    .filter((t): t is TripTransaction => t !== null);
}

/** Combined feed for the transactions section of My Trips. */
export async function fetchTransactionsFeed(
  opts: { page?: number; limit?: number } = {},
  signal?: AbortSignal
): Promise<TransactionsFeed> {
  const page = opts.page ?? 1;
  const limit = opts.limit ?? tripsPageSize();
  const [payments, txns] = await Promise.all([
    safe(fetchPaymentHistory({ page, limit }, signal)),
    page === 1 ? safe(fetchUserTransactions(signal)) : Promise.resolve({ ok: true as const, value: [] as TripTransaction[] }),
  ]);
  const payRows = payments.ok ? payments.value.payments : [];
  const ledger = txns.ok ? txns.value : [];
  return {
    payments: payRows,
    transactions: page === 1 ? dedupeAgainstPayments(ledger, payRows) : [],
    paymentsError: !payments.ok,
    transactionsError: page === 1 && !txns.ok,
    paymentsPage: page,
    paymentsTotal: payments.ok ? payments.value.total : 0,
    paymentsPages: payments.ok ? payments.value.pages : 1,
  };
}

/** Fetch the next payments page and merge (deduped by key). */
export async function fetchNextPaymentsPage(
  prev: TransactionsFeed,
  signal?: AbortSignal
): Promise<TransactionsFeed> {
  if (prev.paymentsPage >= prev.paymentsPages) return prev;
  const next = await fetchTransactionsFeed(
    { page: prev.paymentsPage + 1, limit: tripsPageSize() },
    signal
  );
  const seen = new Set(prev.payments.map((p) => p.key));
  const fresh = next.payments.filter((p) => !seen.has(p.key));
  return {
    ...prev,
    payments: [...prev.payments, ...fresh],
    paymentsPage: next.paymentsPage,
    paymentsTotal: next.paymentsTotal || prev.paymentsTotal,
    paymentsPages: next.paymentsPages || prev.paymentsPages,
    paymentsError: next.paymentsError,
  };
}
