import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { PaymentStatusCard } from '@/components/payment/PaymentStatusCard';
import { PaymentSummary } from '@/components/payment/PaymentSummary';
import { SecureCheckout } from '@/components/payment/SecureCheckout';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { usePayment } from '@/hooks/usePayment';
import { getPaymentEnvironment } from '@/config/environment';
import { getPaymentStatus } from '@/services/paymentApi';
import {
  launchCashfreeCheckout,
  PaymentSdkUnavailableError,
  type CheckoutSignal,
} from '@/services/cashfreeCheckout';
import type { PaymentServiceType, PaymentState } from '@/types/payment';
import { paymentStateLabel } from '@/utils/paymentStatus';
import { Spacing } from '@/constants/theme';

type Params = {
  type?: string;
  bookingId?: string;
  orderId?: string;
  amount?: string;
  simulation?: string;
  session?: string;
};

const POLL_INTERVALS_MS = [2000, 3000, 5000, 8000, 10000, 12000];

/**
 * Phase 14M/N/Q — payment processing.
 *
 * - Real orders: launches the Cashfree RN SDK checkout (sandbox only).
 *   SDK callbacks are SIGNALS — every outcome runs the authoritative
 *   backend verify endpoint; client callbacks never prove payment.
 * - Simulated orders (DEV_*): an explicitly-labelled sandbox simulation
 *   drives the same verify endpoint with simulatedResult.
 * - Bounded polling with backoff covers webhooks/late confirmations;
 *   polling resumes on app foreground and never spins indefinitely.
 */
export default function PaymentProcessingScreen() {
  const params = useLocalSearchParams<Params>();
  const type: PaymentServiceType = params.type === 'cab' ? 'cab' : 'accommodation';
  const bookingId = typeof params.bookingId === 'string' ? params.bookingId : '';
  const orderId = typeof params.orderId === 'string' ? params.orderId : '';
  const amount = params.amount ? Number(params.amount) : null;
  const simulation = params.simulation === '1';
  const sessionId = typeof params.session === 'string' ? params.session : '';

  const payment = usePayment();
  const [status, setStatus] = useState<PaymentState>('processing');
  const [statusMessage, setStatusMessage] = useState('Waiting for payment confirmation…');
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const verifyInFlight = useRef(false);
  const checkoutCleanup = useRef<(() => void) | null>(null);
  const pollingRef = useRef(false);
  const doneRef = useRef(false);

  const goResult = useCallback(
    (state: PaymentState, message?: string) => {
      if (doneRef.current) return;
      doneRef.current = true;
      router.replace({
        pathname: '/payment/result',
        params: {
          type,
          bookingId,
          state,
          ...(message ? { message } : {}),
        },
      });
    },
    [type, bookingId],
  );

  const goConfirmation = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    router.replace({
      pathname: '/payment/booking-confirmation',
      params: { type, bookingId },
    });
  }, [type, bookingId]);

  /** Bounded status polling — resumes on foreground, stops on terminal state. */
  const pollLoop = useCallback(async () => {
    if (doneRef.current || pollingRef.current) return;
    pollingRef.current = true;
    try {
      for (let i = 0; i < POLL_INTERVALS_MS.length; i++) {
        if (doneRef.current) return;
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVALS_MS[i]));
        try {
          const s = await getPaymentStatus(type, bookingId);
          if (doneRef.current) return;
          const state = s.payment.state;
          setStatus(state);
          if (state === 'paid') {
            goConfirmation();
            return;
          }
          if (state === 'failed' || state === 'cancelled' || state === 'expired') {
            goResult(state, paymentStateLabel(state));
            return;
          }
          if (state === 'reconciliation_required') {
            goResult('reconciliation_required', 'Payment received but booking confirmation needs review.');
            return;
          }
        } catch {
          // keep polling within the bounded window
        }
      }
      if (!doneRef.current) {
        setStatus('pending_verification');
        setStatusMessage('Still confirming. Check My Trips shortly — your payment is safe.');
      }
    } finally {
      pollingRef.current = false;
    }
  }, [type, bookingId, goConfirmation, goResult]);

  /** Authoritative verify — the only path that can confirm payment. */
  const runVerify = useCallback(
    async (simulatedResult?: 'paid' | 'failed' | 'pending') => {
      if (!bookingId || verifyInFlight.current) return;
      verifyInFlight.current = true;
      setVerifying(true);
      try {
        const result = await payment.verify(type, bookingId, {
          orderId: orderId || undefined,
          simulatedResult,
        });
        if (result.status === 'PAID') {
          goConfirmation();
          return;
        }
        if (result.status === 'FAILED' || result.status === 'EXPIRED' || result.status === 'CANCELLED') {
          goResult('failed', `Payment ${result.status.toLowerCase()}.`);
          return;
        }
        setStatus('pending_verification');
        setStatusMessage('Payment received — final confirmation is still processing.');
        void pollLoop();
      } catch {
        setStatus('pending_verification');
        setStatusMessage('Could not confirm payment yet. We will keep checking — please do not pay again.');
        void pollLoop();
      } finally {
        verifyInFlight.current = false;
        setVerifying(false);
      }
    },
    [bookingId, orderId, payment, type, goConfirmation, goResult, pollLoop],
  );

  // Launch checkout once on mount (real orders only).
  useEffect(() => {
    if (!bookingId || simulation || doneRef.current) return;
    const order = {
      bookingId,
      orderId,
      paymentSessionId: sessionId || undefined,
      amount: amount ?? 0,
      currency: 'INR' as const,
      environment: getPaymentEnvironment() ?? 'sandbox',
    };
    const kickoff = Promise.resolve().then(() => {
      try {
        checkoutCleanup.current = launchCashfreeCheckout(order, (signal: CheckoutSignal) => {
          if (signal.type === 'verify') {
            setStatus('pending_verification');
            setStatusMessage('Checkout finished — verifying with the server…');
            void runVerify();
          } else if (signal.type === 'error') {
            setStatus('failed');
            setStatusMessage(signal.message || 'Checkout was not completed.');
            void pollLoop();
          }
        });
        void pollLoop();
      } catch (e) {
        if (e instanceof PaymentSdkUnavailableError) {
          setSdkError(e.message);
          setStatus('unavailable');
          setStatusMessage('Cashfree checkout requires a development build of the app.');
        } else {
          setSdkError(e instanceof Error ? e.message : 'Could not start checkout.');
          setStatus('unavailable');
        }
      }
    });
    return () => {
      void kickoff;
      checkoutCleanup.current?.();
      checkoutCleanup.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);

  // Foreground resume: re-check status when the app returns to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active' && !doneRef.current) {
        void runVerify();
        void pollLoop();
      }
    });
    return () => sub.remove();
  }, [runVerify, pollLoop]);

  const handleSimulate = useCallback(
    (result: 'paid' | 'failed' | 'pending') => {
      void runVerify(result);
    },
    [runVerify],
  );

  const retryStatus = useCallback(() => {
    void runVerify();
    void pollLoop();
  }, [runVerify, pollLoop]);

  return (
    <ScreenContainer scroll>
      <PageHeader title="Payment" subtitle={orderId || undefined} showBack={false} />
      <View style={styles.content}>
        <PaymentStatusCard
          state={status}
          message={statusMessage}
          reference={orderId || bookingId || null}
        />

        <PaymentSummary
          title={type === 'cab' ? 'Cab booking' : 'Accommodation booking'}
          amount={amount}
          lines={[
            { label: 'Booking', value: bookingId.slice(-8).toUpperCase() },
            { label: 'Environment', value: `Cashfree ${getPaymentEnvironment() === 'production' ? 'production' : 'sandbox'}` },
          ]}
        />

        {simulation ? (
          <SecureCheckout
            amount={amount}
            simulation
            busy={verifying}
            onPay={() => undefined}
            onSimulate={handleSimulate}
          />
        ) : (
          <View style={styles.actions}>
            <AppButton
              title={verifying ? 'Verifying…' : 'Check payment status'}
              variant="outline"
              loading={verifying}
              onPress={retryStatus}
            />
            <AppButton
              title="My Trips"
              variant="text"
              onPress={() => router.replace('/(tabs)/trips')}
            />
          </View>
        )}

        {sdkError ? (
          <AppText variant="caption" color="warning" style={styles.note}>
            {sdkError} You can still check the payment status — the server decides the outcome.
          </AppText>
        ) : null}
        <AppText variant="caption" color="textMuted" style={styles.note}>
          Payment is confirmed only by the server. Do not pay again while the status is uncertain.
        </AppText>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.lg },
  actions: { gap: Spacing.sm },
  note: { textAlign: 'center' },
});
