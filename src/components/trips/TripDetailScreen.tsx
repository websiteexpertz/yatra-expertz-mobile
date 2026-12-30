import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { TRIPS_API_ENABLED, fetchBookingDetail, fetchCabBookingDetail, fetchEnquiryDetail } from '@/services/tripsApi';
import { isPaymentApiEnabled } from '@/config/environment';
import { listBookingDocuments, openBookingDocument, openCabInvoice, openCabVoucher } from '@/services/tripDocumentsApi';
import type {
  BookingDetail,
  BookingDocumentMeta,
  CabBookingDetail,
  EnquiryDetail,
} from '@/types/trips';
import { parseTripKey } from '@/utils/tripKey';
import { Colors, Spacing } from '@/constants/theme';
import type { IconName } from '@/constants/icons';

type DetailState =
  | { kind: 'booking'; detail: BookingDetail; documents: BookingDocumentMeta[] | null }
  | { kind: 'cab'; detail: CabBookingDetail }
  | { kind: 'enquiry'; detail: EnquiryDetail };

function money(amount?: number, currency = 'INR'): string | undefined {
  if (amount === undefined || amount <= 0) return undefined;
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

function fmtDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function Row({ label, value, icon }: { label: string; value?: string | null; icon?: IconName }) {
  if (!value) return null;
  return (
    <View style={styles.row}>
      {icon ? <AppIcon name={icon} size={15} color={Colors.textMuted} /> : null}
      <AppText variant="bodySecondary" color="textMuted" style={styles.rowLabel}>
        {label}
      </AppText>
      <AppText variant="bodySecondary" color="textPrimary" style={styles.rowValue}>
        {value}
      </AppText>
    </View>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <AppText variant="sectionHeading" style={{ fontSize: 17 }}>
      {children}
    </AppText>
  );
}


/** Params for "Get help" deep-link into the Phase 12 support request form. */
function supportParams(state: DetailState): { bookingRef: string; bookingTitle: string; bookingKind: string } | null {
  if (state.kind === 'booking') {
    const ref = state.detail.bookingReference;
    return ref ? { bookingRef: ref, bookingTitle: state.detail.propertyName ?? ref, bookingKind: 'booking' } : null;
  }
  if (state.kind === 'cab') {
    const ref = state.detail.bookingReference;
    return ref ? { bookingRef: ref, bookingTitle: state.detail.vehicleModel ?? ref, bookingKind: 'cab' } : null;
  }
  return { bookingRef: state.detail.id, bookingTitle: 'My enquiry', bookingKind: 'enquiry' };
}

export function TripDetailScreen({ tripKey }: { tripKey: string }) {
  const parsed = parseTripKey(tripKey);
  const [state, setState] = useState<DetailState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!parsed || !TRIPS_API_ENABLED) {
      setLoading(false);
      setError(true);
      return;
    }
    setLoading(true);
    setError(false);
    try {
      if (parsed.source === 'booking') {
        const detail = await fetchBookingDetail(parsed.id);
        setState({ kind: 'booking', detail, documents: null });
        // Document metadata is best-effort — a failure never blocks the detail.
        listBookingDocuments(parsed.id)
          .then((documents) => setState((prev) => (prev?.kind === 'booking' ? { ...prev, documents } : prev)))
          .catch(() => setState((prev) => (prev?.kind === 'booking' ? { ...prev, documents: [] } : prev)));
      } else if (parsed.source === 'cabBooking') {
        setState({ kind: 'cab', detail: await fetchCabBookingDetail(parsed.id) });
      } else {
        setState({ kind: 'enquiry', detail: await fetchEnquiryDetail(parsed.category, parsed.id) });
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [parsed]);

  useEffect(() => {
    const kickoff = Promise.resolve().then(() => load());
    return () => {
      void kickoff;
    };
  }, [load]);

  const runAction = useCallback(async (key: string, fn: () => Promise<void>) => {
    setActionBusy(key);
    setActionError(null);
    try {
      await fn();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Could not open the document.');
    } finally {
      setActionBusy(null);
    }
  }, []);

  if (!TRIPS_API_ENABLED) {
    return (
      <ScreenContainer>
        <PageHeader title="Trip details" showBack />
        <EmptyState icon="wifiOff" title="Trip history is not connected" message="Live trip services are not configured for this build." />
      </ScreenContainer>
    );
  }

  if (loading) {
    return (
      <ScreenContainer>
        <PageHeader title="Trip details" showBack />
        <LoadingState label="Loading trip details…" />
      </ScreenContainer>
    );
  }

  if (error || !parsed || !state) {
    return (
      <ScreenContainer>
        <PageHeader title="Trip details" showBack />
        <ErrorState title="Couldn't load this trip" message="It may have been removed or you may not have access to it." onRetry={() => void load()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <PageHeader title="Trip details" showBack />
      <View style={styles.content}>
        {state.kind === 'booking' ? (
          <>
            <AppCard>
              <AppText variant="sectionHeading">{state.detail.propertyName ?? state.detail.packageTitle ?? 'Booking'}</AppText>
              {state.detail.packageTitle && state.detail.propertyName !== state.detail.packageTitle ? (
                <AppText variant="bodySecondary" color="textSecondary">{state.detail.packageTitle}</AppText>
              ) : null}
              <AppText variant="caption" color="textMuted">
                {state.detail.bookingReference ? `Ref ${state.detail.bookingReference}` : ''}
                {state.detail.bookingStatus ? ` · Booking ${state.detail.bookingStatus}` : ''}
                {state.detail.paymentStatus ? ` · Payment ${state.detail.paymentStatus}` : ''}
              </AppText>
            </AppCard>
            <AppCard>
              <SectionTitle>Stay details</SectionTitle>
              <Row label="Check-in" value={fmtDate(state.detail.checkIn)} icon="calendar" />
              <Row label="Check-out" value={fmtDate(state.detail.checkOut)} icon="calendar" />
              <Row label="Nights" value={state.detail.nights ? String(state.detail.nights) : undefined} />
              <Row label="Guests" value={state.detail.guests ? String(state.detail.guests) : undefined} icon="users" />
              <Row label="Rooms" value={state.detail.rooms ? String(state.detail.rooms) : undefined} />
              <Row label="Room type" value={state.detail.roomType ?? state.detail.roomName} />
              <Row label="City" value={state.detail.city} icon="location" />
              {state.detail.packageId ? <Row label="Package ID" value={state.detail.packageId} /> : null}
              {state.detail.accommodationType ? <Row label="Accommodation" value={state.detail.accommodationType} /> : null}
              {state.detail.budget ? <Row label="Budget" value={state.detail.budget} /> : null}
              {state.detail.modeOfTravel ? <Row label="Mode of travel" value={state.detail.modeOfTravel} /> : null}
              {state.detail.carType ? <Row label="Car type" value={state.detail.carType} /> : null}
              {state.detail.additionalDetails ? <Row label="Additional details" value={state.detail.additionalDetails} /> : null}
            </AppCard>
            <AppCard>
              <SectionTitle>Payment summary</SectionTitle>
              <Row label="Base price" value={money(state.detail.basePrice, state.detail.currency)} icon="receipt" />
              <Row label="Taxes" value={money(state.detail.taxes, state.detail.currency)} />
              <Row label="Platform fee" value={money(state.detail.platformFee, state.detail.currency)} />
              <Row label="Total" value={money(state.detail.totalAmount ?? state.detail.totalPrice, state.detail.currency)} />
              <Row label="Payment method" value={state.detail.paymentMethod} icon="card" />
              <Row label="Refund status" value={state.detail.refundStatus} />
            </AppCard>
            <AppCard>
              <SectionTitle>Traveller</SectionTitle>
              <Row label="Name" value={state.detail.guestName} icon="userPlus" />
              <Row label="Email" value={state.detail.guestEmail} icon="mail" />
              <Row label="Phone" value={state.detail.guestPhone} icon="phone" />
              <Row label="Special requests" value={state.detail.specialRequests} />
              <Row label="Booked on" value={fmtDate(state.detail.createdAt)} icon="clock" />
              {state.detail.cancellationReason ? <Row label="Cancellation reason" value={state.detail.cancellationReason} /> : null}
            </AppCard>
            <AppCard>
              <SectionTitle>Documents</SectionTitle>
              {state.documents === null ? (
                <AppText variant="bodySecondary" color="textMuted">Loading documents…</AppText>
              ) : state.documents.length === 0 ? (
                <AppText variant="bodySecondary" color="textMuted">
                  No documents are available for this booking yet.
                </AppText>
              ) : (
                state.documents.map((doc) => {
                  const generated = (doc.generationStatus ?? '').toUpperCase() === 'GENERATED';
                  return (
                    <View key={doc.documentId} style={styles.docRow}>
                      <View style={styles.docInfo}>
                        <AppIcon name="receipt" size={16} color={Colors.primary} />
                        <View style={styles.docText}>
                          <AppText variant="bodySecondary" color="textPrimary" numberOfLines={1}>
                            {doc.documentNumber ?? doc.documentType ?? 'Document'}
                          </AppText>
                          <AppText variant="caption" color="textMuted">
                            {doc.documentType ?? ''}
                            {generated ? '' : doc.generationStatus ? ` · ${doc.generationStatus.toLowerCase()}` : ''}
                          </AppText>
                        </View>
                      </View>
                      {generated ? (
                        <AppButton
                          title="Open"
                          variant="outline"
                          size="small"
                          loading={actionBusy === `doc-${doc.documentId}`}
                          onPress={() => void runAction(`doc-${doc.documentId}`, () => openBookingDocument(state.detail.id, doc))}
                        />
                      ) : (
                        <AppText variant="caption" color="textMuted">
                          {doc.generationStatus === 'PENDING' ? 'Pending' : 'Unavailable'}
                        </AppText>
                      )}
                    </View>
                  );
                })
              )}
            </AppCard>
          </>
        ) : null}

        {state.kind === 'cab' ? (
          <>
            <AppCard>
              <AppText variant="sectionHeading">
                {[state.detail.vehicleModel, state.detail.vehicleCategory].filter(Boolean).join(' ') || 'Cab booking'}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {state.detail.bookingReference ? `Ref ${state.detail.bookingReference}` : ''}
                {state.detail.status ? ` · ${state.detail.status}` : ''}
                {state.detail.paymentStatus ? ` · Payment ${state.detail.paymentStatus}` : ''}
              </AppText>
            </AppCard>
            <AppCard>
              <SectionTitle>Trip details</SectionTitle>
              <Row label="Pickup" value={state.detail.pickupLocation} icon="location" />
              <Row label="Drop" value={state.detail.dropoffLocation} icon="location" />
              {(state.detail.stops ?? []).length ? <Row label="Stops" value={(state.detail.stops ?? []).join(', ')} /> : null}
              <Row label="Pickup at" value={fmtDate(state.detail.pickupAt)} icon="calendar" />
              {state.detail.returnAt ? <Row label="Return at" value={fmtDate(state.detail.returnAt)} /> : null}
              <Row label="Trip type" value={state.detail.tripType} />
              {state.detail.rentalPackage ? <Row label="Package" value={state.detail.rentalPackage} /> : null}
              <Row label="Passengers" value={state.detail.passengers ? String(state.detail.passengers) : undefined} icon="users" />
              <Row label="Luggage" value={state.detail.luggage ? String(state.detail.luggage) : undefined} />
              {state.detail.distanceKm ? <Row label="Distance" value={`${state.detail.distanceKm} km`} icon="route" /> : null}
              <Row label="Vehicle" value={[state.detail.vehicleFuelType, state.detail.vehicleColor].filter(Boolean).join(' · ') || undefined} />
            </AppCard>
            <AppCard>
              <SectionTitle>Fare</SectionTitle>
              <Row label="Base fare" value={money(state.detail.fareBase, state.detail.fareCurrency)} icon="receipt" />
              <Row label="Per km" value={state.detail.farePerKm ? money(state.detail.farePerKm, state.detail.fareCurrency) : undefined} />
              <Row label="Driver allowance" value={money(state.detail.driverAllowance, state.detail.fareCurrency)} />
              <Row label="Roof carrier" value={money(state.detail.roofCarrierFare, state.detail.fareCurrency)} />
              <Row label="Government tax" value={money(state.detail.governmentTax, state.detail.fareCurrency)} />
              <Row label="Estimated total" value={money(state.detail.estimatedFare, state.detail.fareCurrency)} />
              <Row label="Amount paid" value={money(state.detail.paymentStatus === 'paid' ? state.detail.estimatedFare : 0, state.detail.fareCurrency)} icon="card" />
              {isPaymentApiEnabled() &&
              state.detail.paymentStatus !== 'paid' &&
              state.detail.status !== 'cancelled' &&
              state.detail.status !== 'confirmed' &&
              (state.detail.estimatedFare ?? 0) > 0 ? (
                <AppButton
                  title="Pay now"
                  size="small"
                  style={styles.payButton}
                  onPress={() =>
                    router.push({
                      pathname: '/payment/review',
                      params: { type: 'cab', bookingId: state.detail.id },
                    })
                  }
                />
              ) : null}
            </AppCard>
            <AppCard>
              <SectionTitle>Traveller</SectionTitle>
              <Row label="Name" value={state.detail.fullName} icon="userPlus" />
              <Row label="Email" value={state.detail.email} icon="mail" />
              <Row label="Phone" value={state.detail.phone} icon="phone" />
              <Row label="Pickup address" value={state.detail.pickupAddress} />
              <Row label="Drop address" value={state.detail.dropAddress} />
              <Row label="Special requests" value={state.detail.specialRequests} />
              <Row label="Booked on" value={fmtDate(state.detail.createdAt)} icon="clock" />
            </AppCard>
            <AppCard>
              <SectionTitle>Documents</SectionTitle>
              <AppText variant="bodySecondary" color="textMuted">
                Vouchers and invoices are generated for your booking. Invoices are available after payment.
              </AppText>
              <View style={styles.actionRow}>
                <AppButton
                  title="Download voucher"
                  variant="outline"
                  size="small"
                  loading={actionBusy === 'voucher'}
                  onPress={() => void runAction('voucher', () => openCabVoucher(state.detail.id))}
                />
                {state.detail.paymentStatus === 'paid' ? (
                  <AppButton
                    title="Download invoice"
                    variant="outline"
                    size="small"
                    loading={actionBusy === 'invoice'}
                    onPress={() => void runAction('invoice', () => openCabInvoice(state.detail.id))}
                  />
                ) : null}
              </View>
            </AppCard>
          </>
        ) : null}

        {state.kind === 'enquiry' ? (
          <>
            <AppCard>
              <AppText variant="sectionHeading">
                {state.detail.category === 'property'
                  ? 'Property enquiry'
                  : state.detail.category === 'package'
                    ? 'Package enquiry'
                    : 'Service enquiry'}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {state.detail.status ? `Status: ${state.detail.status}` : ''}
                {state.detail.createdAt ? ` · Sent ${fmtDate(state.detail.createdAt)}` : ''}
              </AppText>
            </AppCard>
            <AppCard>
              <SectionTitle>Enquiry details</SectionTitle>
              {Object.entries(state.detail.details).map(([key, value]) => {
                if (value === null || value === undefined || value === '') return null;
                const text =
                  typeof value === 'object'
                    ? Object.entries(value as Record<string, unknown>)
                        .filter(([, v]) => v !== null && v !== undefined && v !== '')
                        .map(([k, v]) => `${k.replace(/([A-Z])/g, ' $1').toLowerCase()}: ${String(v)}`)
                        .join('\n')
                    : String(value);
                if (!text) return null;
                return (
                  <View key={key} style={styles.detailBlock}>
                    <AppText variant="caption" color="textMuted" style={styles.detailKey}>
                      {key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}
                    </AppText>
                    <AppText variant="bodySecondary" color="textPrimary">
                      {text}
                    </AppText>
                  </View>
                );
              })}
            </AppCard>
            <AppCard>
              <AppText variant="bodySecondary" color="textMuted">
                This is an enquiry, not a confirmed booking. Our travel team will contact you to confirm
                availability and pricing. You can track its status here.
              </AppText>
            </AppCard>
          </>
        ) : null}

        {(() => {
          const sp = supportParams(state);
          return sp ? (
            <AppButton
              title="Get help with this booking"
              variant="outline"
              size="small"
              leadingIcon="support"
              onPress={() =>
                router.push({
                  pathname: '/support/create-request',
                  params: { ...sp, category: 'booking' },
                })
              }
              style={styles.supportButton}
            />
          ) : null;
        })()}

        {actionError ? (
          <AppText variant="bodySecondary" color="error" style={styles.actionError}>
            {actionError}
          </AppText>
        ) : null}
        <AppText variant="caption" color="textMuted" style={styles.readOnlyNote}>
          Trip history is read-only in this release. Cancellations and refunds are handled by our
          travel team; eligible payments are completed from the Pay now button or booking review.
        </AppText>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { gap: Spacing.md, paddingTop: Spacing.lg },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, paddingVertical: 3 },
  rowLabel: { width: 110 },
  rowValue: { flex: 1, textAlign: 'right' },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  docInfo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flex: 1 },
  docText: { flex: 1, gap: 1 },
  actionRow: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' },
  detailBlock: { gap: 2, paddingVertical: Spacing.xs },
  detailKey: { textTransform: 'capitalize' },
  actionError: { textAlign: 'center' },
  readOnlyNote: { textAlign: 'center', paddingBottom: Spacing.lg },
  supportButton: { alignSelf: 'center' },
  payButton: { alignSelf: 'flex-start', marginTop: Spacing.sm },
});
