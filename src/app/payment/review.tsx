import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PriceBreakdown } from '@/components/payment/PriceBreakdown';
import { PaymentSummary } from '@/components/payment/PaymentSummary';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { useAuth } from '@/context/AuthContext';
import { useBookingDraft } from '@/context/BookingContext';
import { usePayment } from '@/hooks/usePayment';
import { getPaymentStatus, PaymentApiError } from '@/services/paymentApi';
import { getPaymentEnvironment, isPaymentApiEnabled } from '@/config/environment';
import type { PaymentStatusResponse } from '@/types/payment';
import { formatINR } from '@/utils/paymentStatus';
import { Colors, Radius, Spacing } from '@/constants/theme';

type PayableType = 'accommodation' | 'cab';

/**
 * Phase 14I/J — Review & Pay.
 *
 * Accommodation: renders the server-authoritative quote from the Phase 8
 * draft (room charges, tax slabs, discounts, charges — never recomputed
 * client-side) and converts it into a pending booking + Cashfree order.
 *
 * Cab: renders the owner-visible verified fare for an eligible cab booking
 * (fare already confirmed server-side; payment is pay-to-confirm).
 *
 * The Pay button only prepares the order; checkout itself runs on
 * /payment/processing where the Cashfree SDK (or labelled simulation)
 * executes and backend verification decides the outcome.
 */
export default function PaymentReviewScreen() {
  const params = useLocalSearchParams<{ type?: string; bookingId?: string }>();
  const type: PayableType = params.type === 'cab' ? 'cab' : 'accommodation';
  const cabBookingId = typeof params.bookingId === 'string' ? params.bookingId : '';

  const { draft } = useBookingDraft();
  const { status: authStatus } = useAuth();
  const payment = usePayment();

  const [cabStatus, setCabStatus] = useState<PaymentStatusResponse | null>(null);
  const [cabLoading, setCabLoading] = useState(false);
  const [cabError, setCabError] = useState<string | null>(null);
  const [payOption, setPayOption] = useState<'full' | 'commission'>('full');
  const [accepted, setAccepted] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const enabled = isPaymentApiEnabled();
  const quote = draft?.quote ?? null;

  // Accommodation requires the live review quote; cab requires a booking id.
  const ready =
    type === 'accommodation'
      ? Boolean(draft && quote && draft.reviewToken && draft.guestDetails)
      : Boolean(cabBookingId);

  useEffect(() => {
    if (!enabled || authStatus !== 'authenticated') {
      if (enabled && authStatus === 'guest') {
        router.replace(`/login?next=${encodeURIComponent(type === 'cab' ? `/payment/review?type=cab&bookingId=${cabBookingId}` : '/payment/review')}`);
      }
      return;
    }
    if (type !== 'cab' || !cabBookingId) return;
    let cancelled = false;
    const kickoff = Promise.resolve().then(() => {
      if (cancelled) return;
      setCabLoading(true);
      setCabError(null);
      return getPaymentStatus('cab', cabBookingId);
    });
    kickoff
      .then((s) => { if (!cancelled && s) setCabStatus(s); })
      .catch((e) => {
        if (!cancelled) {
          setCabError(e instanceof PaymentApiError ? e.message : 'Could not load this booking.');
        }
      })
      .finally(() => { if (!cancelled) setCabLoading(false); });
    return () => { cancelled = true; };
  }, [enabled, authStatus, type, cabBookingId]);

  const accommodationLines = useMemo(() => {
    if (!quote) return [];
    const p = quote.pricing;
    const lines = [
      { label: 'Room charges', amount: p.accommodation ?? p.nightlyRate * p.nights },
    ];
    if (p.discount > 0) lines.push({ label: 'Discount', amount: -p.discount });
    if (p.additionalCharges > 0) lines.push({ label: 'Additional charges', amount: p.additionalCharges });
    if (p.otherCharges > 0) lines.push({ label: 'Other charges', amount: p.otherCharges });
    lines.push({ label: 'Tax & charges', amount: p.taxes });
    return lines;
  }, [quote]);

  const payableAmount = useMemo(() => {
    if (type === 'cab') return cabStatus?.payment.amount ?? null;
    if (!quote) return null;
    return payOption === 'commission'
      ? quote.pricing.advancePaymentAmount
      : quote.pricing.fullPaymentAmount ?? quote.pricing.total;
  }, [type, cabStatus, quote, payOption]);

  const cabPayable =
    type === 'cab' &&
    cabStatus &&
    cabStatus.payment.state !== 'paid' &&
    !['confirmed', 'completed', 'cancelled'].includes(String(cabStatus.payment.bookingStatus || '').toLowerCase());

  const canPay =
    enabled &&
    authStatus === 'authenticated' &&
    ready &&
    accepted &&
    payableAmount != null &&
    payableAmount > 0 &&
    payment.phase !== 'preparing' &&
    (type === 'accommodation' || Boolean(cabPayable));

  const handlePay = useCallback(async () => {
    if (!canPay) return;
    setActionError(null);
    try {
      if (type === 'accommodation') {
        if (!draft?.reviewToken || !draft.guestDetails || !quote) return;
        const prepared = await payment.prepareAccommodation({
          reviewToken: draft.reviewToken,
          guestDetails: draft.guestDetails,
          paymentOption: payOption,
          acceptedPolicyVersion: quote.policyVersion,
        });
        router.push({
          pathname: '/payment/processing',
          params: {
            type: 'accommodation',
            bookingId: prepared.bookingId,
            orderId: prepared.order.orderId,
            amount: String(prepared.order.amount),
            simulation: prepared.order.simulation ? '1' : '0',
            session: prepared.order.paymentSessionId ?? '',
          },
        });
      } else {
        const prepared = await payment.prepareCab(cabBookingId);
        router.push({
          pathname: '/payment/processing',
          params: {
            type: 'cab',
            bookingId: prepared.bookingId,
            orderId: prepared.order.orderId,
            amount: String(prepared.order.amount),
            simulation: prepared.order.simulation ? '1' : '0',
            session: prepared.order.paymentSessionId ?? '',
          },
        });
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Could not start payment. Please try again.');
    }
  }, [canPay, type, draft, quote, payOption, payment, cabBookingId]);

  if (!enabled) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Review & pay" showBack />
        <EmptyState
          icon="info"
          title="Payments are not enabled"
          message="Sandbox payments are not configured for this build. Your booking review is unaffected."
          actionLabel="Back"
          onAction={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      </ScreenContainer>
    );
  }

  if (authStatus === 'loading') {
    return (
      <ScreenContainer>
        <PageHeader title="Review & pay" showBack />
        <LoadingState label="Checking your session…" />
      </ScreenContainer>
    );
  }

  if (type === 'cab' && cabLoading) {
    return (
      <ScreenContainer>
        <PageHeader title="Review & pay" showBack />
        <LoadingState label="Loading your cab booking…" />
      </ScreenContainer>
    );
  }

  if (type === 'cab' && (cabError || !cabStatus)) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Review & pay" showBack />
        <ErrorState
          title="Booking unavailable"
          message={cabError ?? 'This cab booking could not be found or is not eligible for payment.'}
          onRetry={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  if (type === 'accommodation' && !ready) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Review & pay" showBack />
        <EmptyState
          icon="searchOff"
          title="No booking review found"
          message="Complete the booking review first — your quote and price are confirmed by the server there."
          actionLabel="Back to review"
          onAction={() => (router.canGoBack() ? router.back() : router.replace('/booking/review'))}
        />
      </ScreenContainer>
    );
  }

  const b = cabStatus?.booking;
  const cabLines = cabStatus
    ? [
        ...(cabStatus.payment.orderAmount != null && cabStatus.payment.orderAmount !== cabStatus.payment.amount
          ? [{ label: 'Order amount', amount: cabStatus.payment.orderAmount }]
          : []),
      ]
    : [];

  return (
    <ScreenContainer scroll={false} padded={false} edges={['left', 'right', 'bottom']}>
      <PageHeader
        title="Review & pay"
        subtitle={type === 'cab' ? 'Cab booking' : draft?.property.name}
        showBack
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {type === 'accommodation' && quote ? (
          <>
            <AppCard>
              <AppText variant="cardTitle">{quote.property.name}</AppText>
              <AppText variant="bodySecondary" color="textSecondary">
                {[quote.rooms.map((r) => `${r.roomCount}× ${r.name}`).join(', '), `${quote.selection.nights} night${quote.selection.nights === 1 ? '' : 's'}`, `${quote.selection.guests} guest${quote.selection.guests === 1 ? '' : 's'}`]
                  .filter(Boolean)
                  .join(' · ')}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {quote.selection.checkIn} → {quote.selection.checkOut}
                {quote.guestDetails?.name ? ` · ${quote.guestDetails.name}` : ''}
              </AppText>
            </AppCard>

            <PriceBreakdown
              lines={accommodationLines}
              totalAmount={payOption === 'commission' ? quote.pricing.advancePaymentAmount : quote.pricing.fullPaymentAmount ?? quote.pricing.total}
              footnote={
                payOption === 'commission' && quote.pricing.balanceAtProperty != null
                  ? `Balance of ${formatINR(quote.pricing.balanceAtProperty)} payable at the property.`
                  : undefined
              }
            />

            {quote.pricing.advancePaymentAmount != null && quote.pricing.advancePaymentAmount > 0 ? (
              <View style={styles.optionCard}>
                <AppText variant="cardTitle">Payment option</AppText>
                <AppButton
                  title={`Pay in full — ${formatINR(quote.pricing.fullPaymentAmount ?? quote.pricing.total)}`}
                  variant={payOption === 'full' ? 'primary' : 'outline'}
                  size="small"
                  onPress={() => setPayOption('full')}
                />
                <AppButton
                  title={`Pay advance — ${formatINR(quote.pricing.advancePaymentAmount)} (balance at property)`}
                  variant={payOption === 'commission' ? 'primary' : 'outline'}
                  size="small"
                  onPress={() => setPayOption('commission')}
                />
              </View>
            ) : null}
          </>
        ) : null}

        {type === 'cab' && cabStatus && b ? (
          <>
            <AppCard>
              <AppText variant="cardTitle">{[b.vehicleType, b.propertyName].filter(Boolean).join(' · ') || 'Cab booking'}</AppText>
              <AppText variant="bodySecondary" color="textSecondary">
                {[b.pickupLocation, b.dropLocation].filter(Boolean).join(' → ')}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {[b.travelDate, b.guestName].filter(Boolean).join(' · ')}
              </AppText>
            </AppCard>
            <PriceBreakdown
              lines={cabLines}
              totalLabel="Confirmed fare"
              totalAmount={cabStatus.payment.amount}
              footnote="Final fare confirmed by our team. Payment confirms your cab booking."
            />
            {cabStatus.payment.state === 'paid' ? (
              <View style={styles.paidNote}>
                <AppIcon name="checkCircle" size={16} color={Colors.success} />
                <AppText variant="bodySecondary" color="success">
                  This booking is already paid{cabStatus.payment.bookingStatus ? ` (${cabStatus.payment.bookingStatus})` : ''}.
                </AppText>
              </View>
            ) : null}
          </>
        ) : null}

        {quote?.cancellationPolicy?.summary ? (
          <View style={styles.policyCard}>
            <AppText variant="cardTitle">Cancellation policy</AppText>
            <AppText variant="bodySecondary">{quote.cancellationPolicy.summary}</AppText>
          </View>
        ) : null}

        <View style={styles.acceptRow}>
          <AppButton
            title={accepted ? '✓' : ''}
            variant={accepted ? 'primary' : 'outline'}
            size="small"
            onPress={() => setAccepted((v) => !v)}
            style={styles.acceptButton}
          />
          <AppText variant="bodySecondary" color="textSecondary" style={styles.acceptText}>
            I have reviewed the price, dates and cancellation terms, and authorise this payment.
          </AppText>
        </View>

        {actionError ? (
          <AppText variant="bodySecondary" color="error">{actionError}</AppText>
        ) : null}
        {payment.error ? (
          <AppText variant="bodySecondary" color="error">{payment.error}</AppText>
        ) : null}

        <PaymentSummary
          title={type === 'cab' ? 'Cab booking payment' : 'Accommodation payment'}
          amount={payableAmount}
          lines={[{ label: 'Environment', value: `Cashfree ${getPaymentEnvironment() === 'production' ? 'production' : 'sandbox'}` }]}
        />

        <View style={{ height: 24 }} />
      </ScrollView>

      <View style={styles.footer}>
        <AppButton
          title={payment.phase === 'preparing' ? 'Preparing…' : `Pay ${formatINR(payableAmount)}`}
          fullWidth
          loading={payment.phase === 'preparing'}
          disabled={!canPay}
          onPress={() => void handlePay()}
        />
        {!accepted ? (
          <AppText variant="caption" color="textMuted" style={styles.footerHint}>
            Review and accept the terms above to enable payment.
          </AppText>
        ) : null}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.lg },
  optionCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  policyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  paidNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.successBackground,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  acceptRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  acceptButton: { minWidth: 44 },
  acceptText: { flex: 1 },
  footer: {
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
    gap: Spacing.xs,
  },
  footerHint: { textAlign: 'center' },
});
