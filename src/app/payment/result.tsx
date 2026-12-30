import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PaymentStatusCard } from '@/components/payment/PaymentStatusCard';
import { PaymentSummary } from '@/components/payment/PaymentSummary';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { getPaymentStatus } from '@/services/paymentApi';
import type { PaymentServiceType, PaymentState, PaymentStatusResponse } from '@/types/payment';
import { canRetryPayment, formatINR, isUncertainPaymentState, paymentStateLabel } from '@/utils/paymentStatus';
import { Spacing } from '@/constants/theme';

const RESULT_COPY: Partial<Record<PaymentState, { title: string; message: string }>> = {
  failed: { title: 'Payment failed', message: 'The payment could not be completed. No amount was charged.' },
  cancelled: { title: 'Payment cancelled', message: 'Checkout was cancelled before completion.' },
  expired: { title: 'Payment expired', message: 'This payment session expired before it was completed.' },
  pending_verification: {
    title: 'Confirming your payment',
    message: 'We are still confirming the result with the payment provider. Please do not pay again.',
  },
  processing: {
    title: 'Processing payment',
    message: 'Your payment is being processed. This can take a few moments.',
  },
  reconciliation_required: {
    title: 'Payment needs review',
    message: 'We received your payment but booking confirmation requires a manual check. Our team has been notified — please do not pay again.',
  },
};

/**
 * Phase 14T — accurate result screen for failed, abandoned, expired,
 * pending and reconciliation states. Retry is offered only for states the
 * backend considers safe; uncertain states route to My Trips instead.
 */
export default function PaymentResultScreen() {
  const params = useLocalSearchParams<{ type?: string; bookingId?: string; state?: string; message?: string }>();
  const type: PaymentServiceType = params.type === 'cab' ? 'cab' : 'accommodation';
  const bookingId = typeof params.bookingId === 'string' ? params.bookingId : '';
  const stateParam = (params.state as PaymentState) || 'failed';
  const [status, setStatus] = useState<PaymentStatusResponse | null>(null);

  useEffect(() => {
    if (!bookingId) return;
    let cancelled = false;
    getPaymentStatus(type, bookingId)
      .then((s) => { if (!cancelled) setStatus(s); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [type, bookingId]);

  const state: PaymentState = status?.payment.state ?? stateParam;
  const copy = RESULT_COPY[state] ?? { title: paymentStateLabel(state), message: params.message };
  const amount = status?.payment.amount ?? null;
  const canRetry = canRetryPayment(state) && Boolean(status?.payment.orderId === null || status?.payment.state !== 'paid');
  const uncertain = isUncertainPaymentState(state);

  return (
    <ScreenContainer scroll>
      <PageHeader title="Payment result" showBack={false} />
      <View style={styles.content}>
        <PaymentStatusCard
          state={state}
          title={copy.title}
          message={copy.message ?? params.message}
          reference={status?.payment.orderId ?? bookingId}
        />

        <PaymentSummary
          title={type === 'cab' ? 'Cab booking' : 'Accommodation booking'}
          amount={amount}
          lines={[
            ...(status?.booking.bookingReference ? [{ label: 'Booking ref', value: status.booking.bookingReference }] : []),
            { label: 'Payment status', value: paymentStateLabel(state) },
            { label: 'Booking status', value: status?.payment.bookingStatus ?? '—' },
          ]}
        />

        <View style={styles.actions}>
          {state === 'paid' ? (
            <AppButton
              title="View booking details"
              fullWidth
              onPress={() => router.replace({ pathname: '/payment/booking-confirmation', params: { type, bookingId } })}
            />
          ) : null}
          {canRetry && !uncertain ? (
            <AppButton
              title="Try payment again"
              variant="outline"
              fullWidth
              onPress={() =>
                router.replace({
                  pathname: '/payment/review',
                  params: type === 'cab' ? { type: 'cab', bookingId } : {},
                })
              }
            />
          ) : null}
          {uncertain ? (
            <AppButton
              title="Check status in My Trips"
              variant="outline"
              fullWidth
              onPress={() => router.replace('/(tabs)/trips')}
            />
          ) : null}
          <AppButton title="My Trips" variant="text" onPress={() => router.replace('/(tabs)/trips')} />
          <AppButton
            title="Get support"
            variant="text"
            onPress={() =>
              router.push({
                pathname: '/support/create-request',
                params: { bookingRef: status?.booking.bookingReference ?? bookingId, bookingTitle: 'Payment issue', bookingKind: type === 'cab' ? 'cab' : 'booking', category: 'booking' },
              })
            }
          />
        </View>

        {uncertain ? (
          <AppText variant="caption" color="textMuted" style={styles.note}>
            {formatINR(amount)} may already be paid — we are confirming it. Retrying payment is disabled
            until the outcome is known.
          </AppText>
        ) : null}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.lg },
  actions: { gap: Spacing.sm },
  note: { textAlign: 'center' },
});
