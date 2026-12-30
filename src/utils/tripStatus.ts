import type { TripDisplayStatus, TripRecordKind } from '@/types/trips';

/**
 * Status interpretation for My Trips records.
 *
 * Backend collections store raw status strings (bookingStatus,
 * paymentStatus, enquiry status) that differ per source. These helpers
 * map them to honest display categories — an unrecognized status always
 * falls back to 'unknown', never to 'confirmed'.
 */

const BOOKING_STATUS: Record<string, TripDisplayStatus> = {
  pending: 'pending',
  awaiting_payment: 'payment-pending',
  payment_pending: 'payment-pending',
  confirmed: 'confirmed',
  completed: 'completed',
  cancelled: 'cancelled',
  canceled: 'cancelled',
  failed: 'failed',
  expired: 'cancelled',
};

const PAYMENT_STATUS: Record<string, TripDisplayStatus> = {
  unpaid: 'payment-pending',
  pending: 'payment-pending',
  initiated: 'payment-pending',
  created: 'payment-pending',
  paid: 'confirmed',
  success: 'confirmed',
  captured: 'confirmed',
  authorized: 'confirmed',
  failed: 'failed',
  cancelled: 'cancelled',
  refunded: 'refunded',
  refund_initiated: 'refund-pending',
  refund_pending: 'refund-pending',
};

const ENQUIRY_STATUS: Record<string, TripDisplayStatus> = {
  pending: 'enquiry-submitted',
  new: 'enquiry-submitted',
  submitted: 'enquiry-submitted',
  received: 'enquiry-submitted',
  under_review: 'awaiting-response',
  in_progress: 'awaiting-response',
  contacted: 'awaiting-response',
  responded: 'awaiting-response',
  confirmed: 'confirmed',
  accepted: 'confirmed',
  completed: 'completed',
  cancelled: 'cancelled',
  canceled: 'cancelled',
  closed: 'completed',
};

function norm(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function bookingDisplayStatus(
  bookingStatus?: string | null,
  paymentStatus?: string | null
): TripDisplayStatus {
  const bs = BOOKING_STATUS[norm(bookingStatus)];
  if (bs) return bs;
  const ps = PAYMENT_STATUS[norm(paymentStatus)];
  if (ps) return ps;
  return 'unknown';
}

export function paymentOnlyStatus(paymentStatus?: string | null): TripDisplayStatus {
  return PAYMENT_STATUS[norm(paymentStatus)] ?? 'unknown';
}

export function enquiryDisplayStatus(status?: string | null): TripDisplayStatus {
  return ENQUIRY_STATUS[norm(status)] ?? 'unknown';
}

const TXN_STATUS: Record<string, TripDisplayStatus> = {
  success: 'confirmed',
  paid: 'confirmed',
  captured: 'confirmed',
  authorized: 'confirmed',
  completed: 'confirmed',
  pending: 'payment-pending',
  initiated: 'payment-pending',
  created: 'payment-pending',
  unpaid: 'payment-pending',
  failed: 'failed',
  cancelled: 'cancelled',
  canceled: 'cancelled',
  refunded: 'refunded',
  refund_initiated: 'refund-pending',
  refund_pending: 'refund-pending',
  'refund-pending': 'refund-pending',
  unknown: 'unknown',
};

/**
 * Display status for a payment/transaction row. Unrecognized, empty or
 * explicitly "unknown" upstream values map to 'unknown' → the UI shows
 * "Status unavailable" — never a fabricated Pending.
 */
export function transactionDisplayStatus(raw?: string | null): TripDisplayStatus {
  const s = norm(raw);
  if (!s) return 'unknown';
  return TXN_STATUS[s] ?? 'unknown';
}

/** Human-readable label for a normalized display status. */
export function tripStatusLabel(status: TripDisplayStatus, kind?: TripRecordKind): string {
  switch (status) {
    case 'enquiry-submitted':
      return kind === 'enquiry' ? 'Enquiry sent' : 'Submitted';
    case 'awaiting-response':
      return 'Awaiting response';
    case 'payment-pending':
      return 'Payment pending';
    case 'refund-pending':
      return 'Refund in progress';
    case 'refunded':
      return 'Refunded';
    case 'unknown':
      return 'Status unavailable';
    default:
      return status.charAt(0).toUpperCase() + status.slice(1);
  }
}

/** Statuses that sort a record into "upcoming" vs "past" buckets. */
export function isUpcomingStatus(status: TripDisplayStatus): boolean {
  return status === 'confirmed' || status === 'pending' || status === 'payment-pending';
}

export function isPastStatus(status: TripDisplayStatus): boolean {
  return (
    status === 'completed' ||
    status === 'cancelled' ||
    status === 'failed' ||
    status === 'refunded' ||
    status === 'refund-pending'
  );
}

const PAST_BUCKET_STATUSES = new Set<TripDisplayStatus>([
  'completed',
  'cancelled',
  'failed',
  'refunded',
  'refund-pending',
]);

function startOfToday(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

/**
 * Upcoming/Past bucketing for the time filter — combines verified status
 * with travel dates:
 *  - Terminal statuses (completed/cancelled/failed/refunded) → past.
 *  - A journey whose end date is still today or in the future → upcoming
 *    (covers ongoing stays and round-trip cab bookings).
 *  - A journey that already ended → past.
 *  - Enquiries are status-driven only: they are requests, not reservations,
 *    and must never be bucketed by a fallback createdAt date.
 *  - Missing/unparseable dates on non-terminal records → upcoming (we cannot
 *    prove they are past; they stay visible rather than disappearing).
 */
export function tripTimeBucket(
  record: { kind: string; displayStatus: TripDisplayStatus; journeyDate?: string; dateRange?: { start?: string; end?: string } },
  now: Date = new Date()
): 'upcoming' | 'past' {
  if (PAST_BUCKET_STATUSES.has(record.displayStatus)) return 'past';
  if (record.kind === 'enquiry') return 'upcoming';
  const today = startOfToday(now);
  const endRaw = record.dateRange?.end;
  const end = endRaw ? Date.parse(endRaw) : NaN;
  if (!Number.isNaN(end)) return end >= today ? 'upcoming' : 'past';
  const startRaw = record.dateRange?.start ?? record.journeyDate;
  const start = startRaw ? Date.parse(startRaw) : NaN;
  if (!Number.isNaN(start)) return start >= today ? 'upcoming' : 'past';
  return 'upcoming';
}
