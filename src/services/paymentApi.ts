import { Platform } from 'react-native';

import { getApiBaseUrl, getPaymentEnvironment, isPaymentApiEnabled, isAuthApiEnabled } from '@/config/environment';
import { getAccessToken } from '@/services/sessionManager';
import type {
  PaymentOrder,
  PaymentServiceType,
  PaymentStatusResponse,
  PendingBooking,
  VerifyResult,
} from '@/types/payment';
import type { GuestDetails } from '@/types/booking';
import { fetchWithTimeout } from '@/services/fetchWithTimeout';

/**
 * Phase 14 — payment API adapter.
 *
 * Contract (isolated backend):
 *   POST /api/bookings                     → create pending booking from the
 *                                            booking-review quote (requires
 *                                            X-Booking-Review-Token + auth)
 *   POST /api/payments/cashfree            → accommodation order + session
 *   POST /api/payments/cashfree/cab        → cab order + session
 *   POST /api/payments/cashfree/verify     → authoritative accommodation verify
 *   POST /api/payments/cashfree/cab/verify → authoritative cab verify
 *   GET  /api/user/payments/status         → owner-scoped recovery status
 *
 * Every mutation is gated on isPaymentApiEnabled() (api source + sandbox
 * env) AND an authenticated traveller session. The client NEVER sends an
 * amount, status or booking-owned proof — the backend re-validates
 * ownership, quote, price and provider state server-side.
 */

export class PaymentApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'PaymentApiError';
    this.status = status;
    this.code = code;
  }
}

function assertEnabled(): void {
  if (!isPaymentApiEnabled() || !isAuthApiEnabled()) {
    throw new PaymentApiError(0, 'PAYMENTS_UNAVAILABLE', 'Payments are not enabled in this build.');
  }
  if (!getAccessToken()) {
    throw new PaymentApiError(401, 'AUTH_REQUIRED', 'Please sign in to continue to payment.');
  }
}

async function paymentRequest<T>(
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
  extraHeaders?: Record<string, string>,
  signal?: AbortSignal,
): Promise<T> {
  assertEnabled();
  const accessToken = getAccessToken();
  const res = await fetchWithTimeout(`${getApiBaseUrl()}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Client-Platform': Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...extraHeaders,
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
    throw new PaymentApiError(
      res.status,
      String(data?.code || data?.error || 'unknown'),
      String(data?.error || `Request failed (${res.status})`),
    );
  }
  return data as T;
}

export type CreatePendingBookingInput = {
  reviewToken: string;
  guestDetails: GuestDetails;
  paymentOption: 'full' | 'commission';
  acceptedTerms: true;
  acceptedPolicyVersion: string;
};

/** POST /api/bookings — converts the review quote into a pending booking. */
export async function createPendingBooking(
  input: CreatePendingBookingInput,
  signal?: AbortSignal,
): Promise<PendingBooking> {
  return paymentRequest<PendingBooking>(
    'POST',
    '/api/bookings',
    {
      guestDetails: input.guestDetails,
      paymentOption: input.paymentOption,
      acceptedTerms: input.acceptedTerms,
      acceptedPolicyVersion: input.acceptedPolicyVersion,
    },
    { 'X-Booking-Review-Token': input.reviewToken },
    signal,
  );
}

function normalizeOrder(data: Record<string, unknown>, bookingId: string): PaymentOrder {
  return {
    bookingId,
    orderId: String(data.orderId || ''),
    paymentSessionId: data.paymentSessionId ? String(data.paymentSessionId) : undefined,
    amount: Number(data.amount),
    currency: 'INR',
    environment: getPaymentEnvironment() ?? 'sandbox',
    simulation: data.simulation === true || data.mock === true,
    redirectUrl: data.redirectUrl ? String(data.redirectUrl) : undefined,
  };
}

/** POST /api/payments/cashfree — accommodation (hotel/homestay/luxury) order. */
export async function createAccommodationOrder(
  bookingId: string,
  options?: { reviewToken?: string },
  signal?: AbortSignal,
): Promise<PaymentOrder> {
  const data = await paymentRequest<Record<string, unknown>>(
    'POST',
    '/api/payments/cashfree',
    { bookingId },
    options?.reviewToken ? { 'X-Booking-Review-Token': options.reviewToken } : undefined,
    signal,
  );
  return normalizeOrder(data, bookingId);
}

/** POST /api/payments/cashfree/cab — eligible cab booking order. */
export async function createCabOrder(
  bookingId: string,
  signal?: AbortSignal,
): Promise<PaymentOrder> {
  const data = await paymentRequest<Record<string, unknown>>(
    'POST',
    '/api/payments/cashfree/cab',
    { bookingId },
    undefined,
    signal,
  );
  return normalizeOrder(data, bookingId);
}

/** POST /api/payments/cashfree/verify — authoritative accommodation verify. */
export async function verifyAccommodationPayment(
  bookingId: string,
  options?: { simulatedResult?: 'paid' | 'failed' | 'pending' },
  signal?: AbortSignal,
): Promise<VerifyResult> {
  const data = await paymentRequest<Record<string, unknown>>(
    'POST',
    '/api/payments/cashfree/verify',
    { bookingId, ...(options?.simulatedResult ? { simulatedResult: options.simulatedResult } : {}) },
    undefined,
    signal,
  );
  return {
    status: String(data.status || 'PENDING'),
    simulation: data.simulation === true,
    bookingReference: data.bookingReference ? String(data.bookingReference) : undefined,
  };
}

/** POST /api/payments/cashfree/cab/verify — authoritative cab verify. */
export async function verifyCabPayment(
  bookingId: string,
  options?: { orderId?: string; simulatedResult?: 'paid' | 'failed' | 'pending' },
  signal?: AbortSignal,
): Promise<VerifyResult> {
  const data = await paymentRequest<Record<string, unknown>>(
    'POST',
    '/api/payments/cashfree/cab/verify',
    {
      bookingId,
      ...(options?.orderId ? { orderId: options.orderId } : {}),
      ...(options?.simulatedResult ? { simulatedResult: options.simulatedResult } : {}),
    },
    undefined,
    signal,
  );
  return {
    status: String(data.status || 'PENDING'),
    simulation: data.simulation === true,
    bookingReference: data.bookingReference ? String(data.bookingReference) : undefined,
    estimatedFare: data.estimatedFare != null ? Number(data.estimatedFare) : undefined,
  };
}

/**
 * GET /api/user/payments/status — owner-scoped recovery/status read.
 * Never finalizes; used by processing polling and interrupted-payment
 * recovery.
 */
export async function getPaymentStatus(
  type: PaymentServiceType,
  bookingId: string,
  signal?: AbortSignal,
): Promise<PaymentStatusResponse> {
  return paymentRequest<PaymentStatusResponse>(
    'GET',
    `/api/user/payments/status?type=${type}&bookingId=${encodeURIComponent(bookingId)}`,
    undefined,
    undefined,
    signal,
  );
}
