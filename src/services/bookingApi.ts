import { Platform } from 'react-native';

import { getApiBaseUrl, isAccommodationApiEnabled } from '@/config/environment';
import { getAccessToken } from '@/services/sessionManager';
import type { BookingQuote, GuestDetails, RoomSelection } from '@/types/booking';
import type { BookingPropertyType, StaySearchParams } from '@/types/accommodation';
import { fetchWithTimeout } from '@/services/fetchWithTimeout';

/**
 * Booking-review API adapter — the ONLY booking surface Phase 8 uses.
 *
 * Verified contract (lib/services/booking-review.ts):
 *   POST /api/booking-review          → creates a non-mutating quote record
 *                                       (booking_review_quotes); returns
 *                                       { quote, reviewToken? } — the raw
 *                                       token is only exposed to native
 *                                       clients (X-Client-Platform header or
 *                                       Bearer auth).
 *   GET  /api/booking-review          → current quote via X-Booking-Review-Token
 *   PATCH /api/booking-review         → update guestDetails/paymentOption
 *                                       (requires a validated traveller
 *                                       session — 401 otherwise)
 *
 * POST /api/bookings and /api/payments/* are deliberately NOT called:
 * they create pending bookings / Cashfree orders (inventory + payment
 * side-effects) which are out of scope for Phase 8.
 */

const BASE_URL = getApiBaseUrl();

export type BookingReviewErrorCode =
  | 'QUOTE_EXPIRED'
  | 'NO_SESSION'
  | 'BOOKING_OWNERSHIP_MISMATCH'
  | 'PRICE_CHANGED'
  | 'CHECKOUT_STARTED'
  | 'AUTH_REQUIRED'
  | 'ROOM_UNAVAILABLE'
  | 'DATES_BLOCKED'
  | 'OCCUPANCY_EXCEEDED'
  | 'PROPERTY_UNAVAILABLE'
  | 'network'
  | 'unknown';

export class BookingReviewError extends Error {
  status: number;
  code: BookingReviewErrorCode;
  quote?: BookingQuote;
  returnPath?: string;

  constructor(status: number, code: BookingReviewErrorCode, message: string, extras?: { quote?: BookingQuote; returnPath?: string }) {
    super(message);
    this.name = 'BookingReviewError';
    this.status = status;
    this.code = code;
    this.quote = extras?.quote;
    this.returnPath = extras?.returnPath;
  }
}

async function reviewRequest<T>(
  method: 'GET' | 'POST' | 'PATCH',
  body?: unknown,
  reviewToken?: string | null,
  signal?: AbortSignal
): Promise<T> {
  if (!isAccommodationApiEnabled()) {
    throw new BookingReviewError(0, 'unknown', 'Accommodation API is not configured for this build.');
  }
  const accessToken = getAccessToken();
  const res = await fetchWithTimeout(`${BASE_URL}/api/booking-review`, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Client-Platform': Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(reviewToken ? { 'X-Booking-Review-Token': reviewToken } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });
  let data: Record<string, unknown> | null = null;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = (data?.error as string) || `Request failed (${res.status})`;
    const code = (data?.code as BookingReviewErrorCode) || 'unknown';
    throw new BookingReviewError(res.status, code, err, {
      quote: data?.quote as BookingQuote | undefined,
      returnPath: data?.returnPath as string | undefined,
    });
  }
  return data as T;
}

export type QuoteSelectionInput = {
  propertyType: BookingPropertyType;
  propertyId: string;
  roomId: string;
  checkIn: string;
  checkOut: string;
  rooms: number;
  guests: number;
  roomItems?: RoomSelection[];
};

/** POST — create a fresh server-authoritative quote. Non-mutating. */
export async function createBookingReview(
  selection: QuoteSelectionInput,
  guestDetails?: GuestDetails,
  signal?: AbortSignal
): Promise<{ quote: BookingQuote; reviewToken: string | null }> {
  const res = await reviewRequest<{ quote: BookingQuote; reviewToken?: string }>(
    'POST',
    { ...selection, guestDetails },
    null,
    signal
  );
  return { quote: res.quote, reviewToken: res.reviewToken ?? null };
}

/** GET — revalidate an existing quote (price/availability/expiry). */
export async function getBookingReview(
  reviewToken: string,
  signal?: AbortSignal
): Promise<BookingQuote> {
  const res = await reviewRequest<{ quote: BookingQuote }>('GET', undefined, reviewToken, signal);
  return res.quote;
}

/** PATCH — persist guest details / payment option on the quote (auth required). */
export async function updateBookingReview(
  reviewToken: string,
  patch: { guestDetails?: GuestDetails; paymentOption?: 'full' | 'commission'; acceptUpdatedPrice?: boolean },
  signal?: AbortSignal
): Promise<BookingQuote> {
  const res = await reviewRequest<{ quote: BookingQuote }>('PATCH', patch, reviewToken, signal);
  return res.quote;
}

/** Build the quote selection from a booking draft + stay search. */
export function draftToSelection(
  draft: {
    property: { id: string; bookingType: BookingPropertyType };
    search: StaySearchParams;
    roomSelections: RoomSelection[];
  }
): QuoteSelectionInput {
  const totalRooms = draft.roomSelections.reduce((s, r) => s + r.roomCount, 0);
  const guests = draft.search.adults + draft.search.children;
  const first = draft.roomSelections[0];
  return {
    propertyType: draft.property.bookingType,
    propertyId: draft.property.id,
    roomId: first?.roomId ?? '',
    checkIn: draft.search.checkIn ?? '',
    checkOut: draft.search.checkOut ?? '',
    rooms: totalRooms,
    guests,
    roomItems: draft.roomSelections.length > 1 ? draft.roomSelections : undefined,
  };
}
