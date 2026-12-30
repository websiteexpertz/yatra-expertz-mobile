import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PaymentStatusCard } from '@/components/payment/PaymentStatusCard';
import { PriceBreakdown } from '@/components/payment/PriceBreakdown';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppText } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { getPaymentStatus } from '@/services/paymentApi';
import {
  listBookingDocuments,
  openBookingDocument,
  openCabInvoice,
  openCabVoucher,
} from '@/services/tripDocumentsApi';
import type { BookingDocumentMeta } from '@/types/trips';
import type { PaymentServiceType, PaymentStatusResponse } from '@/types/payment';
import { formatINR } from '@/utils/paymentStatus';
import { Spacing } from '@/constants/theme';

function Row({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.row}>
      <AppText variant="bodySecondary" color="textMuted" style={styles.rowLabel}>{label}</AppText>
      <AppText variant="bodySecondary" color="textPrimary" style={styles.rowValue}>{value}</AppText>
    </View>
  );
}

function fmtDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Phase 14S — post-payment booking details.
 *
 * Rendered ONLY after the backend reports a verified paid state. Every
 * field comes from the owner-scoped payment-status record — nothing is
 * computed or trusted from the client. Documents reuse the Phase 11
 * authenticated PDF pipeline (accommodation booking documents; cab
 * voucher/invoice endpoints).
 */
export default function BookingConfirmationScreen() {
  const params = useLocalSearchParams<{ type?: string; bookingId?: string }>();
  const type: PaymentServiceType = params.type === 'cab' ? 'cab' : 'accommodation';
  const bookingId = typeof params.bookingId === 'string' ? params.bookingId : '';

  const [status, setStatus] = useState<PaymentStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [documents, setDocuments] = useState<BookingDocumentMeta[] | null>(null);
  const [docBusy, setDocBusy] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!bookingId) {
      setError('Missing booking reference.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const s = await getPaymentStatus(type, bookingId);
      setStatus(s);
      if (type === 'accommodation' && s.payment.state === 'paid') {
        listBookingDocuments(bookingId)
          .then(setDocuments)
          .catch(() => setDocuments([]));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your booking.');
    } finally {
      setLoading(false);
    }
  }, [type, bookingId]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const openDoc = useCallback(
    async (key: string, fn: () => Promise<void>) => {
      setDocBusy(key);
      setDocError(null);
      try {
        await fn();
      } catch (e) {
        setDocError(e instanceof Error ? e.message : 'Could not open the document.');
      } finally {
        setDocBusy(null);
      }
    },
    [],
  );

  if (loading) {
    return (
      <ScreenContainer>
        <PageHeader title="Booking confirmed" showBack={false} />
        <LoadingState label="Loading your booking…" />
      </ScreenContainer>
    );
  }

  if (error || !status) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Booking" showBack={false} />
        <ErrorState title="Could not load booking" message={error ?? 'Something went wrong.'} onRetry={() => void load()} />
      </ScreenContainer>
    );
  }

  const paid = status.payment.state === 'paid';
  const b = status.booking;
  const p = status.payment;

  // Verified price lines from the server snapshot when present.
  const pricing = (b.pricing ?? {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const priceLines = [
    { label: 'Room / fare charges', amount: num(pricing.roomCharges ?? pricing.accommodation ?? pricing.fareSubtotal) },
    { label: 'Tax & charges', amount: num(pricing.taxes ?? pricing.governmentTax) },
    ...(num(pricing.discount) ? [{ label: 'Discount', amount: -(num(pricing.discount) ?? 0) }] : []),
    ...(num(pricing.platformFee ?? pricing.otherCharges) ? [{ label: 'Platform fee', amount: num(pricing.platformFee ?? pricing.otherCharges) }] : []),
  ].filter((l) => l.amount != null);

  return (
    <ScreenContainer scroll>
      <PageHeader title={paid ? 'Booking confirmed' : 'Booking status'} showBack={false} />
      <View style={styles.content}>
        <PaymentStatusCard
          state={p.state}
          title={paid ? 'Payment successful' : undefined}
          message={
            paid
              ? 'Your booking is confirmed. A confirmation has been sent to your email.'
              : p.inventoryConflict
                ? 'Payment received — booking confirmation is under review.'
                : 'Your payment is recorded; booking confirmation is still processing.'
          }
          reference={p.orderId}
        />

        <AppCard>
          <AppText variant="sectionHeading">
            {type === 'cab'
              ? [b.vehicleType, b.propertyName].filter(Boolean).join(' · ') || 'Cab booking'
              : b.propertyName || 'Accommodation booking'}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {b.bookingReference ? `Ref ${b.bookingReference}` : ''}
            {b.bookingReference && p.paymentId ? ' · ' : ''}
            {p.paymentId ? `Payment ${p.paymentId}` : ''}
          </AppText>
        </AppCard>

        {type === 'accommodation' ? (
          <AppCard>
            <AppText variant="cardTitle">Stay details</AppText>
            <Row label="Check-in" value={fmtDate(b.checkIn)} />
            <Row label="Check-out" value={fmtDate(b.checkOut)} />
            <Row label="Guests" value={b.guests != null ? String(b.guests) : null} />
            <Row label="Rooms" value={b.rooms != null ? String(b.rooms) : null} />
            <Row label="Room" value={b.roomType} />
            <Row label="Guest" value={b.guestName} />
            <Row label="Email" value={b.guestEmail} />
            <Row label="Phone" value={b.guestPhone} />
          </AppCard>
        ) : (
          <AppCard>
            <AppText variant="cardTitle">Trip details</AppText>
            <Row label="Pickup" value={b.pickupLocation} />
            <Row label="Drop" value={b.dropLocation} />
            <Row label="Travel date" value={fmtDate(b.travelDate)} />
            <Row label="Vehicle" value={b.vehicleType} />
            <Row label="Guest" value={b.guestName} />
            <Row label="Phone" value={b.guestPhone} />
          </AppCard>
        )}

        {priceLines.length > 0 ? (
          <PriceBreakdown
            lines={priceLines}
            totalLabel="Amount paid"
            totalAmount={p.amount ?? b.amountToPay ?? b.totalPrice}
          />
        ) : (
          <AppCard>
            <AppText variant="cardTitle">Payment</AppText>
            <Row label="Amount paid" value={formatINR(p.amount ?? b.amountToPay)} />
            <Row label="Method" value={p.paymentMethod} />
            <Row label="Paid at" value={p.paidAt ? fmtDate(p.paidAt) : null} />
          </AppCard>
        )}

        {p.simulation ? (
          <AppText variant="caption" color="warning" style={styles.simNote}>
            Sandbox simulation — this is a test payment, not a real charge.
          </AppText>
        ) : null}

        {paid ? (
          <AppCard>
            <AppText variant="cardTitle">Documents</AppText>
            {type === 'accommodation' ? (
              documents === null ? (
                <AppText variant="bodySecondary" color="textMuted">Loading documents…</AppText>
              ) : documents.length === 0 ? (
                <AppText variant="bodySecondary" color="textMuted">
                  Documents are being generated — check My Trips shortly.
                </AppText>
              ) : (
                documents.map((doc) => {
                  const generated = (doc.generationStatus ?? '').toUpperCase() === 'GENERATED';
                  return (
                    <View key={doc.documentId} style={styles.docRow}>
                      <AppText variant="bodySecondary" style={styles.docLabel} numberOfLines={1}>
                        {doc.documentNumber ?? doc.documentType ?? 'Document'}
                      </AppText>
                      {generated ? (
                        <AppButton
                          title="Download"
                          variant="outline"
                          size="small"
                          loading={docBusy === doc.documentId}
                          onPress={() => void openDoc(doc.documentId, () => openBookingDocument(bookingId, doc))}
                        />
                      ) : (
                        <AppText variant="caption" color="textMuted">
                          {doc.generationStatus === 'PENDING' ? 'Pending' : 'Unavailable'}
                        </AppText>
                      )}
                    </View>
                  );
                })
              )
            ) : (
              <View style={styles.docRow}>
                <AppText variant="bodySecondary" style={styles.docLabel}>Cab voucher</AppText>
                <AppButton
                  title="Download"
                  variant="outline"
                  size="small"
                  loading={docBusy === 'voucher'}
                  onPress={() => void openDoc('voucher', () => openCabVoucher(bookingId))}
                />
              </View>
            )}
            {type === 'cab' ? (
              <View style={styles.docRow}>
                <AppText variant="bodySecondary" style={styles.docLabel}>Invoice</AppText>
                <AppButton
                  title="Download"
                  variant="outline"
                  size="small"
                  loading={docBusy === 'invoice'}
                  onPress={() => void openDoc('invoice', () => openCabInvoice(bookingId))}
                />
              </View>
            ) : null}
            {docError ? <AppText variant="caption" color="error">{docError}</AppText> : null}
          </AppCard>
        ) : null}

        <View style={styles.actions}>
          <AppButton
            title="Get support"
            variant="outline"
            onPress={() =>
              router.push({
                pathname: '/support/create-request',
                params: {
                  bookingRef: b.bookingReference ?? bookingId,
                  bookingTitle: b.propertyName ?? 'Booking',
                  bookingKind: type === 'cab' ? 'cab' : 'booking',
                  category: 'booking',
                },
              })
            }
          />
          <AppButton title="My Trips" variant="outline" onPress={() => router.replace('/(tabs)/trips')} />
          <AppButton title="Back to Home" variant="text" onPress={() => router.replace('/')} />
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  rowLabel: { flex: 1 },
  rowValue: { flex: 2, textAlign: 'right' },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  docLabel: { flex: 1 },
  simNote: { textAlign: 'center' },
  actions: { gap: Spacing.sm },
});
