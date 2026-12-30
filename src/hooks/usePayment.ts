import { useCallback, useEffect, useRef, useState } from 'react';

import {
  createAccommodationOrder,
  createCabOrder,
  createPendingBooking,
  getPaymentStatus,
  verifyAccommodationPayment,
  verifyCabPayment,
} from '@/services/paymentApi';
import type { PaymentOrder, PaymentServiceType, PaymentStatusResponse, VerifyResult } from '@/types/payment';
import type { GuestDetails } from '@/types/booking';
import { isTerminalPaymentState } from '@/utils/paymentStatus';
import { createRequestGuard } from '@/utils/requestGuard';

export type PaymentPhase =
  | 'idle'
  | 'preparing'
  | 'ready'
  | 'checkout'
  | 'verifying'
  | 'paid'
  | 'failed'
  | 'pending'
  | 'error';

export type PreparedPayment = {
  bookingId: string;
  order: PaymentOrder;
};

const POLL_INTERVALS_MS = [1500, 2500, 4000, 6000, 8000, 10000];
const POLL_MAX_ATTEMPTS = POLL_INTERVALS_MS.length;

/**
 * Phase 14 — payment orchestration hook.
 *
 * - prepare(): converts the booking-review quote into a pending booking
 *   (accommodation) or reuses the existing cab booking, then creates or
 *   reuses the server-side Cashfree order. Idempotent — safe to call again
 *   after interruption; the backend returns the same ACTIVE order.
 * - verify(): authoritative server-side verification (never trusts SDK
 *   callbacks).
 * - pollUntilSettled(): bounded backoff polling of the owner-scoped status
 *   endpoint for recovery/processing screens.
 */
export function usePayment() {
  const [phase, setPhase] = useState<PaymentPhase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [prepared, setPrepared] = useState<PreparedPayment | null>(null);
  const [guard] = useState(() => createRequestGuard());
  const inFlight = useRef(false);

  const prepareAccommodation = useCallback(
    async (input: {
      reviewToken: string;
      guestDetails: GuestDetails;
      paymentOption: 'full' | 'commission';
      acceptedPolicyVersion: string;
    }): Promise<PreparedPayment> => {
      if (inFlight.current) throw new Error('Payment preparation already in progress.');
      inFlight.current = true;
      setPhase('preparing');
      setError(null);
      const session = guard.begin();
      try {
        const booking = await createPendingBooking(
          {
            reviewToken: input.reviewToken,
            guestDetails: input.guestDetails,
            paymentOption: input.paymentOption,
            acceptedTerms: true,
            acceptedPolicyVersion: input.acceptedPolicyVersion,
          },
          session.signal,
        );
        if (session.stale()) throw new Error('stale');
        const order = await createAccommodationOrder(String(booking._id), { reviewToken: input.reviewToken }, session.signal);
        if (session.stale()) throw new Error('stale');
        const result = { bookingId: String(booking._id), order };
        setPrepared(result);
        setPhase('ready');
        return result;
      } catch (e) {
        if (!session.stale()) {
          setPhase('error');
          setError(e instanceof Error ? e.message : 'Could not prepare payment.');
        }
        throw e;
      } finally {
        inFlight.current = false;
      }
    },
    [guard],
  );

  const prepareCab = useCallback(
    async (bookingId: string): Promise<PreparedPayment> => {
      if (inFlight.current) throw new Error('Payment preparation already in progress.');
      inFlight.current = true;
      setPhase('preparing');
      setError(null);
      const session = guard.begin();
      try {
        const order = await createCabOrder(bookingId, session.signal);
        if (session.stale()) throw new Error('stale');
        const result = { bookingId, order };
        setPrepared(result);
        setPhase('ready');
        return result;
      } catch (e) {
        if (!session.stale()) {
          setPhase('error');
          setError(e instanceof Error ? e.message : 'Could not prepare payment.');
        }
        throw e;
      } finally {
        inFlight.current = false;
      }
    },
    [guard],
  );

  const verify = useCallback(
    async (
      type: PaymentServiceType,
      bookingId: string,
      options?: { orderId?: string; simulatedResult?: 'paid' | 'failed' | 'pending' },
    ): Promise<VerifyResult> => {
      setPhase('verifying');
      const result =
        type === 'cab'
          ? await verifyCabPayment(bookingId, options)
          : await verifyAccommodationPayment(bookingId, options);
      if (result.status === 'PAID') setPhase('paid');
      else if (result.status === 'FAILED' || result.status === 'EXPIRED' || result.status === 'CANCELLED') {
        setPhase('failed');
      } else setPhase('pending');
      return result;
    },
    [],
  );

  /** Bounded polling of the owner-scoped status endpoint. */
  const pollUntilSettled = useCallback(
    async (
      type: PaymentServiceType,
      bookingId: string,
      onUpdate?: (status: PaymentStatusResponse) => void,
    ): Promise<PaymentStatusResponse> => {
      const session = guard.begin();
      let last: PaymentStatusResponse | null = null;
      for (let i = 0; i < POLL_MAX_ATTEMPTS; i++) {
        if (session.stale()) throw new Error('stale');
        try {
          last = await getPaymentStatus(type, bookingId, session.signal);
          if (session.stale()) throw new Error('stale');
          onUpdate?.(last);
          if (isTerminalPaymentState(last.payment.state)) return last;
        } catch {
          // Network blip — keep polling within the bounded window.
        }
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVALS_MS[i]));
      }
      if (last) return last;
      throw new Error('Payment status is still being confirmed. Check My Trips later.');
    },
    [guard],
  );

  const reset = useCallback(() => {
    setPhase('idle');
    setError(null);
    setPrepared(null);
  }, []);

  useEffect(() => () => guard.invalidate(), [guard]);

  return { phase, error, prepared, prepareAccommodation, prepareCab, verify, pollUntilSettled, reset };
}
