import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BookingPriceSummary, StaySummaryCard } from '@/components/accommodation/BookingPriceSummary';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { useAuth } from '@/context/AuthContext';
import { useBookingDraft } from '@/context/BookingContext';
import {
  BookingReviewError,
  createBookingReview,
  draftToSelection,
  updateBookingReview,
} from '@/services/bookingApi';
import { getPaymentEnvironment, isAccommodationApiEnabled, isPaymentApiEnabled } from '@/config/environment';
import type { BookingQuote } from '@/types/booking';
import { Colors, Radius, Spacing } from '@/constants/theme';

type Phase = 'idle' | 'creating' | 'ready' | 'error';

/**
 * Booking review — server-authoritative quote only.
 *
 * - POST /api/booking-review creates a NON-MUTATING quote (no booking, no
 *   inventory hold, no payment order).
 * - PATCH persists guest details and requires a traveller session — guests
 *   are routed through /login with a safe return path.
 * - Payment execution is NOT part of Phase 8: the final CTA is disabled and
 *   labelled honestly.
 */
export default function BookingReviewScreen() {
  const { draft, setQuote, clearDraft } = useBookingDraft();
  const { status: authStatus } = useAuth();
  const [phase, setPhase] = useState<Phase>('idle');
  const [quote, setLocalQuote] = useState<BookingQuote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const creatingRef = useRef(false);

  const apiEnabled = isAccommodationApiEnabled();

  const loadQuote = useCallback(async () => {
    if (!draft || creatingRef.current) return;
    creatingRef.current = true;
    setPhase('creating');
    setError(null);
    setErrorCode(null);
    try {
      const selection = draftToSelection(draft);
      const { quote: q, reviewToken } = await createBookingReview(selection, draft.guestDetails ?? undefined);
      // Persist guest details on the quote when a session exists (PATCH is
      // auth-gated server-side; skip silently for guests — quote still valid).
      let finalQuote = q;
      if (reviewToken && draft.guestDetails && authStatus === 'authenticated') {
        try {
          finalQuote = await updateBookingReview(reviewToken, { guestDetails: draft.guestDetails });
        } catch {
          // Guest-details persistence is best-effort; the quote stands.
        }
      }
      setLocalQuote(finalQuote);
      setQuote(reviewToken, finalQuote);
      setPhase('ready');
    } catch (err) {
      if (err instanceof BookingReviewError) {
        setError(err.message);
        setErrorCode(err.code);
      } else {
        setError('Unable to prepare your booking review. Check your connection and try again.');
        setErrorCode('network');
      }
      setPhase('error');
    } finally {
      creatingRef.current = false;
    }
  }, [draft, authStatus, setQuote]);

  // Create the quote once the draft + auth state are known.
  useEffect(() => {
    if (!draft || !apiEnabled || phase !== 'idle') return;
    if (draft.roomSelections.length === 0 || !draft.search.checkIn || !draft.search.checkOut) {
      void Promise.resolve().then(() => {
        setError('Your booking selection is incomplete. Please start again from the property page.');
        setErrorCode('INCOMPLETE_DRAFT');
        setPhase('error');
      });
      return;
    }
    if (!draft.guestDetails) {
      router.replace('/booking/guests');
      return;
    }
    if (authStatus === 'loading') return;
    if (authStatus !== 'authenticated') {
      // PATCH is auth-gated — send the user through login with a safe return.
      router.replace('/login?next=%2Fbooking%2Freview');
      return;
    }
    void Promise.resolve().then(() => loadQuote());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, apiEnabled, phase, authStatus]);

  // Fixture mode: no live quote exists — show the honest fixture state.
  if (!apiEnabled) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Booking review" showBack />
        <EmptyState
          icon="info"
          title="Live booking review unavailable"
          message="Accommodation booking review requires the isolated test backend. Fixture mode cannot create a real quote."
          actionLabel="Back to property"
          onAction={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      </ScreenContainer>
    );
  }

  if (!draft) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Booking review" showBack />
        <EmptyState
          icon="searchOff"
          title="No booking in progress"
          message="Choose a property, dates and rooms first."
          actionLabel="Back to Home"
          onAction={() => router.replace('/')}
        />
      </ScreenContainer>
    );
  }

  const roomSummary = quote
    ? quote.rooms.map((r) => `${r.roomCount}× ${r.name}`).join(', ')
    : draft.roomSelections
        .map((s) => {
          const room = draft.property.rooms?.find((r) => r.id === s.roomId);
          return `${s.roomCount}× ${room?.name ?? s.roomId}`;
        })
        .join(', ');

  return (
    <ScreenContainer scroll={false} padded={false} edges={['left', 'right', 'bottom']}>
      <PageHeader title="Booking review" subtitle={draft.property.name} showBack />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {phase === 'creating' || phase === 'idle' ? (
          <LoadingState label="Preparing your quote…" />
        ) : null}

        {phase === 'error' ? (
          <ErrorState
            title={errorCode === 'QUOTE_EXPIRED' ? 'Review session expired' : 'Could not prepare review'}
            message={error ?? 'Something went wrong.'}
            onRetry={errorCode === 'INCOMPLETE_DRAFT' ? undefined : loadQuote}
          />
        ) : null}

        {quote ? (
          <>
            {quote.priceChanged ? (
              <View style={styles.noticeCard}>
                <AppIcon name="warning" size={15} color={Colors.warning} />
                <AppText variant="caption" color="warning" style={styles.noticeText}>
                  The price changed since this quote was created. Refresh to see the current amount.
                </AppText>
                <AppButton title="Refresh quote" size="small" variant="outline" onPress={loadQuote} />
              </View>
            ) : null}

            {quote.checkoutStarted ? (
              <View style={styles.noticeCard}>
                <AppIcon name="info" size={15} color={Colors.info} />
                <AppText variant="caption" color="info" style={styles.noticeText}>
                  A payment attempt was already prepared for this booking.
                </AppText>
              </View>
            ) : null}

            <StaySummaryCard
              quote={quote}
              roomSummary={roomSummary}
              guestSummary={quote.guestDetails?.name ? `Guest: ${quote.guestDetails.name}` : undefined}
            />

            <BookingPriceSummary quote={quote} />

            {quote.cancellationPolicy?.summary ? (
              <View style={styles.policyCard}>
                <AppText variant="cardTitle">Cancellation policy</AppText>
                <AppText variant="bodySecondary">{quote.cancellationPolicy.summary}</AppText>
                {quote.cancellationPolicy.conditions.slice(0, 3).map((c, i) => (
                  <AppText key={i} variant="caption" color="textSecondary">• {c}</AppText>
                ))}
              </View>
            ) : null}

            {quote.property.requiredPoliciesMissing.length > 0 ? (
              <View style={styles.noticeCard}>
                <AppIcon name="warning" size={15} color={Colors.warning} />
                <AppText variant="caption" color="warning" style={styles.noticeText}>
                  This property has not provided its {quote.property.requiredPoliciesMissing.join(', ')} — payment would be unavailable.
                </AppText>
              </View>
            ) : null}

            <AppText variant="caption" color="textMuted" style={styles.expiry}>
              Quote expires {quote.expiresAt ? new Date(quote.expiresAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : 'soon'}. Availability and prices are re-verified by the server.
            </AppText>

            <View style={styles.editRow}>
              <AppButton title="Edit rooms" variant="outline" size="small" onPress={() => router.push('/booking/rooms')} />
              <AppButton title="Edit guests" variant="outline" size="small" onPress={() => router.push('/booking/guests')} />
            </View>

            {isPaymentApiEnabled() ? (
              <View style={styles.paymentNotice}>
                <AppIcon name="shield" size={16} color={Colors.primary} />
                <AppText variant="bodySecondary" color="textSecondary" style={styles.paymentNoticeText}>
                  {getPaymentEnvironment() === 'production'
                    ? 'Secure checkout via Cashfree. Your price is re-verified by the server before payment.'
                    : 'Secure sandbox checkout via Cashfree. Your price is re-verified by the server before payment.'}
                </AppText>
              </View>
            ) : (
              <View style={styles.paymentNotice}>
                <AppIcon name="shield" size={16} color={Colors.primary} />
                <AppText variant="bodySecondary" color="textSecondary" style={styles.paymentNoticeText}>
                  Payment execution is not enabled in this version. This review reserves nothing — no booking or payment has been created.
                </AppText>
              </View>
            )}

            {isPaymentApiEnabled() ? (
              <AppButton
                title="Continue to payment"
                fullWidth
                onPress={() => router.push('/payment/review')}
              />
            ) : (
              <AppButton title="Continue to payment (unavailable)" disabled fullWidth />
            )}
          </>
        ) : null}

        <View style={{ height: 40 }} />
      </ScrollView>

      {phase === 'error' && errorCode !== 'INCOMPLETE_DRAFT' ? (
        <View style={styles.footer}>
          <AppButton title="Start a new search" variant="outline" fullWidth onPress={() => { clearDraft(); router.replace('/'); }} />
        </View>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.lg },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.warningBackground,
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexWrap: 'wrap',
  },
  noticeText: { flex: 1, minWidth: 200 },
  policyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  expiry: { textAlign: 'center' },
  editRow: { flexDirection: 'row', gap: Spacing.md },
  paymentNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  paymentNoticeText: { flex: 1 },
  footer: {
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
  },
});
