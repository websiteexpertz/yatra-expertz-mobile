/* eslint-disable import/first -- jest.mock factories must precede imports */

jest.mock('@/services/sessionManager', () => ({
  getAccessToken: jest.fn(() => null),
}));

import { parseTripKey, tripDetailPath } from '@/utils/tripKey';
import { mergeTripRecords, normalizeAccommodationBooking, normalizeCabBooking, normalizeEnquiry } from '@/utils/tripNormalization';
import { bookingDisplayStatus, enquiryDisplayStatus, isPastStatus, isUpcomingStatus, paymentOnlyStatus, transactionDisplayStatus, tripStatusLabel, tripTimeBucket } from '@/utils/tripStatus';
import type { TripRecord, TripTransaction } from '@/types/trips';

const OBJ_ID = '64a0000000000000000000a1';

describe('tripStatus', () => {
  it('maps booking statuses honestly', () => {
    expect(bookingDisplayStatus('confirmed', 'paid')).toBe('confirmed');
    expect(bookingDisplayStatus('completed', 'paid')).toBe('completed');
    expect(bookingDisplayStatus('cancelled', 'refunded')).toBe('cancelled');
    expect(bookingDisplayStatus('pending', 'pending')).toBe('pending');
  });

  it('falls back to payment status then unknown — never fabricates', () => {
    expect(bookingDisplayStatus('weird-status', 'paid')).toBe('confirmed');
    expect(bookingDisplayStatus(undefined, undefined)).toBe('unknown');
    expect(bookingDisplayStatus('totally-unknown', 'also-unknown')).toBe('unknown');
  });

  it('maps payment-only statuses', () => {
    expect(paymentOnlyStatus('SUCCESS')).toBe('confirmed');
    expect(paymentOnlyStatus('refund_initiated')).toBe('refund-pending');
    expect(paymentOnlyStatus('FAILED')).toBe('failed');
    expect(paymentOnlyStatus('')).toBe('unknown');
  });

  it('maps enquiry statuses to enquiry-specific labels', () => {
    expect(enquiryDisplayStatus('pending')).toBe('enquiry-submitted');
    expect(enquiryDisplayStatus('responded')).toBe('awaiting-response');
    expect(enquiryDisplayStatus('bogus')).toBe('unknown');
  });

  it('labels statuses for display', () => {
    expect(tripStatusLabel('enquiry-submitted', 'enquiry')).toBe('Enquiry sent');
    expect(tripStatusLabel('payment-pending')).toBe('Payment pending');
    expect(tripStatusLabel('unknown')).toBe('Status unavailable');
    expect(tripStatusLabel('confirmed')).toBe('Confirmed');
  });

  it('classifies upcoming vs past', () => {
    expect(isUpcomingStatus('confirmed')).toBe(true);
    expect(isUpcomingStatus('completed')).toBe(false);
    expect(isPastStatus('completed')).toBe(true);
    expect(isPastStatus('pending')).toBe(false);
    expect(isPastStatus('unknown')).toBe(false);
  });
});

describe('normalizeAccommodationBooking', () => {
  const base = {
    _id: OBJ_ID,
    bookingId: 'BK123',
    propertyName: 'Test Hotel',
    propertyType: 'Hotel',
    city: 'Goa',
    checkIn: '2027-01-10',
    checkOut: '2027-01-13',
    guests: 2,
    rooms: 1,
    roomType: 'Deluxe',
    totalAmount: 30000,
    bookingStatus: 'confirmed',
    paymentStatus: 'paid',
    propertyImage: '/uploads/hotel.jpg',
    createdAt: '2026-12-01T00:00:00.000Z',
  };

  it('normalizes a confirmed hotel booking', () => {
    const t = normalizeAccommodationBooking(base);
    expect(t).not.toBeNull();
    expect(t!.key).toBe(`booking:${OBJ_ID}`);
    expect(t!.source).toBe('booking');
    expect(t!.kind).toBe('booking');
    expect(t!.service).toBe('hotel');
    expect(t!.title).toBe('Test Hotel');
    expect(t!.reference).toBe('BK123');
    expect(t!.displayStatus).toBe('confirmed');
    expect(t!.amount).toBe(30000);
    expect(t!.checkIn).toBe('2027-01-10');
    expect(t!.rawBookingStatus).toBe('confirmed');
  });

  it('classifies package bookings by propertyType', () => {
    const t = normalizeAccommodationBooking({ ...base, propertyType: 'package', bookingStatus: 'pending', paymentStatus: 'pending' });
    expect(t!.service).toBe('package');
    expect(t!.kind).toBe('request');
    expect(t!.displayStatus).toBe('pending');
  });

  it('returns null for malformed rows', () => {
    expect(normalizeAccommodationBooking(null)).toBeNull();
    expect(normalizeAccommodationBooking({})).toBeNull();
    expect(normalizeAccommodationBooking({ propertyName: 'x' })).toBeNull();
  });
});

describe('normalizeCabBooking', () => {
  const base = {
    _id: OBJ_ID,
    bookingReference: 'CAB-1',
    status: 'pending',
    paymentStatus: 'unpaid',
    vehicleModel: 'Swift Dzire',
    vehicleCategory: 'Sedan',
    pickupLocation: 'Airport',
    dropoffLocation: 'Hotel',
    pickupAt: '2027-02-01T10:00:00.000Z',
    estimatedFare: 1500,
    fareCurrency: 'INR',
    createdAt: '2026-12-10T00:00:00.000Z',
  };

  it('normalizes a pending cab request', () => {
    const t = normalizeCabBooking(base);
    expect(t).not.toBeNull();
    expect(t!.key).toBe(`cabBooking:${OBJ_ID}`);
    expect(t!.source).toBe('cabBooking');
    expect(t!.kind).toBe('request');
    expect(t!.service).toBe('cab');
    expect(t!.displayStatus).toBe('pending');
    expect(t!.journeySummary).toBe('Airport → Hotel');
    expect(t!.amount).toBe(1500);
  });

  it('treats confirmed/completed cab bookings as bookings', () => {
    expect(normalizeCabBooking({ ...base, status: 'confirmed' })!.kind).toBe('booking');
    expect(normalizeCabBooking({ ...base, status: 'completed' })!.kind).toBe('booking');
  });
});

describe('normalizeEnquiry', () => {
  it('normalizes a property enquiry', () => {
    const t = normalizeEnquiry({
      id: OBJ_ID,
      category: 'property',
      propertyName: 'Beach Villa',
      checkInDate: '2027-03-01',
      checkOutDate: '2027-03-05',
      guestCount: 2,
      status: 'responded',
      createdAt: '2026-12-05T00:00:00.000Z',
    });
    expect(t!.key).toBe(`enquiry:property:${OBJ_ID}`);
    expect(t!.kind).toBe('enquiry');
    expect(t!.service).toBe('property-enquiry');
    expect(t!.enquiryCategory).toBe('property');
    expect(t!.displayStatus).toBe('awaiting-response');
  });

  it('normalizes a package enquiry', () => {
    const t = normalizeEnquiry({
      id: OBJ_ID,
      category: 'package',
      packageTitle: 'Kerala Tour',
      status: 'pending',
      createdAt: '2026-12-05T00:00:00.000Z',
    });
    expect(t!.service).toBe('package');
    expect(t!.displayStatus).toBe('enquiry-submitted');
  });

  it('maps service types to flight/bus/service', () => {
    const flight = normalizeEnquiry({
      id: OBJ_ID,
      category: 'service',
      serviceType: 'flight',
      summary: { from: 'DEL', to: 'GOI', departureDate: '2027-01-01' },
      status: 'pending',
      createdAt: '2026-12-05T00:00:00.000Z',
    });
    expect(flight!.service).toBe('flight');
    expect(flight!.title).toBe('Flight enquiry');
    expect(flight!.journeySummary).toBe('DEL → GOI');

    const bus = normalizeEnquiry({
      id: OBJ_ID,
      category: 'service',
      serviceType: 'bus',
      summary: { from: 'Mumbai', to: 'Pune' },
      status: 'pending',
      createdAt: '2026-12-05T00:00:00.000Z',
    });
    expect(bus!.service).toBe('bus');
    expect(bus!.title).toBe('Bus enquiry');

    const visa = normalizeEnquiry({
      id: OBJ_ID,
      category: 'service',
      serviceType: 'visa',
      status: 'pending',
      createdAt: '2026-12-05T00:00:00.000Z',
    });
    expect(visa!.service).toBe('service');
  });

  it('keeps enquiry classification distinct from bookings', () => {
    const t = normalizeEnquiry({ id: OBJ_ID, category: 'package', status: 'pending', createdAt: '2026-12-05T00:00:00.000Z' });
    expect(t!.kind).toBe('enquiry');
    expect(t!.displayStatus).not.toBe('confirmed');
  });
});

describe('mergeTripRecords', () => {
  it('sorts merged records newest first by journey/created date', () => {
    const mk = (key: string, date?: string): TripRecord => ({
      key,
      source: 'booking',
      sourceId: key,
      kind: 'booking',
      service: 'hotel',
      title: key,
      journeyDate: date,
      displayStatus: 'confirmed',
    });
    const merged = mergeTripRecords([mk('a', '2027-01-01')], [mk('b', '2027-03-01')], [mk('c', '2027-02-01')]);
    expect(merged.map((r) => r.key)).toEqual(['b', 'c', 'a']);
  });
});

describe('parseTripKey', () => {
  it('parses booking keys', () => {
    expect(parseTripKey(`booking:${OBJ_ID}`)).toEqual({ source: 'booking', id: OBJ_ID });
  });

  it('parses cab booking keys', () => {
    expect(parseTripKey(`cabBooking:${OBJ_ID}`)).toEqual({ source: 'cabBooking', id: OBJ_ID });
  });

  it('parses enquiry keys with category', () => {
    expect(parseTripKey(`enquiry:property:${OBJ_ID}`)).toEqual({
      source: 'enquiry',
      category: 'property',
      id: OBJ_ID,
    });
    const pkg = parseTripKey(`enquiry:package:${OBJ_ID}`);
    const svc = parseTripKey(`enquiry:service:${OBJ_ID}`);
    expect(pkg?.source === 'enquiry' && pkg.category).toBe('package');
    expect(svc?.source === 'enquiry' && svc.category).toBe('service');
  });

  it('rejects malformed keys', () => {
    expect(parseTripKey('')).toBeNull();
    expect(parseTripKey('bogus')).toBeNull();
    expect(parseTripKey('enquiry:bogus:' + OBJ_ID)).toBeNull();
    expect(parseTripKey('booking:')).toBeNull();
    expect(parseTripKey('booking:a:b:c')).toBeNull();
  });

  it('round-trips through tripDetailPath', () => {
    const key = `enquiry:package:${OBJ_ID}`;
    const parsed = parseTripKey(decodeURIComponent(tripDetailPath({ key }).split('/trip/')[1]));
    expect(parsed).toEqual({ source: 'enquiry', category: 'package', id: OBJ_ID });
  });
});

// --- Phase 11 final improvements -------------------------------------------

import { advancePage, anyTripPageHasMore, dedupeAgainstPayments, initialTripPages, mergeUniqueTripRecords } from '@/utils/tripFeed';

describe('tripTimeBucket', () => {
  const now = new Date('2026-06-15T12:00:00Z');
  const base = { kind: 'booking', displayStatus: 'confirmed' as const };

  it('buckets future journeys as upcoming', () => {
    expect(tripTimeBucket({ ...base, journeyDate: '2026-07-01', dateRange: { start: '2026-07-01' } }, now)).toBe('upcoming');
  });

  it('buckets ended journeys as past even when status is confirmed', () => {
    expect(tripTimeBucket({ ...base, journeyDate: '2026-06-01', dateRange: { start: '2026-06-01', end: '2026-06-03' } }, now)).toBe('past');
  });

  it('keeps ongoing stays upcoming (end date still in future)', () => {
    expect(
      tripTimeBucket({ ...base, journeyDate: '2026-06-14', dateRange: { start: '2026-06-14', end: '2026-06-18' } }, now)
    ).toBe('upcoming');
  });

  it('terminal statuses are always past regardless of dates', () => {
    expect(
      tripTimeBucket({ ...base, displayStatus: 'cancelled' as const, journeyDate: '2027-01-01', dateRange: { start: '2027-01-01' } }, now)
    ).toBe('past');
    expect(
      tripTimeBucket({ ...base, displayStatus: 'completed' as const, journeyDate: '2027-01-01' }, now)
    ).toBe('past');
  });

  it('enquiries bucket by status only — never by fallback dates', () => {
    expect(
      tripTimeBucket({ kind: 'enquiry', displayStatus: 'enquiry-submitted' as const, journeyDate: '2020-01-01' }, now)
    ).toBe('upcoming');
    expect(
      tripTimeBucket({ kind: 'enquiry', displayStatus: 'cancelled' as const, journeyDate: '2027-01-01' }, now)
    ).toBe('past');
  });

  it('missing or unparseable dates stay upcoming (never silently hidden)', () => {
    expect(tripTimeBucket({ ...base, displayStatus: 'pending' as const }, now)).toBe('upcoming');
    expect(tripTimeBucket({ ...base, journeyDate: 'not-a-date', dateRange: { start: 'garbage' } }, now)).toBe('upcoming');
  });
});

describe('tripFeed pagination helpers', () => {
  it('initial pages request page 1 with unknown totals', () => {
    const p = initialTripPages(20);
    expect(p.bookings).toMatchObject({ nextPage: 1, pageSize: 20, total: null, hasMore: true });
  });

  it('advancePage uses server total to decide hasMore', () => {
    const s = { nextPage: 1, pageSize: 20, total: null, hasMore: true };
    const after = advancePage(s, 1, 20, 45);
    expect(after).toMatchObject({ nextPage: 2, total: 45, hasMore: true });
    const last = advancePage({ ...after, nextPage: 3 }, 3, 5, 45);
    expect(last.hasMore).toBe(false);
  });

  it('advancePage stops on a short page when total is unknown', () => {
    const s = { nextPage: 2, pageSize: 20, total: null, hasMore: true };
    expect(advancePage(s, 2, 20, null).hasMore).toBe(true);
    expect(advancePage(s, 2, 7, null).hasMore).toBe(false);
    expect(advancePage(s, 2, 0, null).hasMore).toBe(false);
  });

  it('mergeUniqueTripRecords dedupes by key across pages', () => {
    const mkRec = (id: string): TripRecord => ({
      key: `booking:${id}`,
      source: 'booking',
      sourceId: id,
      kind: 'booking',
      service: 'hotel',
      title: id,
      displayStatus: 'confirmed',
    });
    const a = mkRec('a');
    const b = mkRec('b');
    const merged = mergeUniqueTripRecords([a, b], [b, mkRec('c')]);
    expect(merged.map((r) => r.key)).toEqual(['booking:a', 'booking:b', 'booking:c']);
  });

  it('anyTripPageHasMore reflects any source', () => {
    const p = initialTripPages(20);
    p.bookings = advancePage(p.bookings, 1, 20, 20);
    expect(anyTripPageHasMore(p)).toBe(true); // cab + enquiries still unknown
    p.cabBookings = advancePage(p.cabBookings, 1, 3, 3);
    p.enquiries = advancePage(p.enquiries, 1, 0, 0);
    expect(anyTripPageHasMore(p)).toBe(false);
  });
});

describe('dedupeAgainstPayments (authoritative IDs only)', () => {
  const pay = (over: Partial<TripTransaction>): TripTransaction => ({
    key: 'k',
    amount: 100,
    ...over,
  });
  const txn = (over: Partial<TripTransaction>): TripTransaction => ({
    key: `txn:${over.transactionId ?? 'x'}`,
    amount: 100,
    ...over,
  });

  it('suppresses a ledger row sharing an authoritative transactionId', () => {
    const payments = [pay({ transactionId: 'CF-123', orderId: 'ORD-1' })];
    const txns = [txn({ transactionId: 'CF-123' }), txn({ transactionId: 'CF-999' })];
    const out = dedupeAgainstPayments(txns, payments);
    expect(out).toHaveLength(1);
    expect(out[0].transactionId).toBe('CF-999');
  });

  it('suppresses a ledger row sharing an authoritative orderId', () => {
    const payments = [pay({ orderId: 'ORD-1', transactionId: 'CF-123' })];
    const txns = [txn({ orderId: 'ORD-1', transactionId: 'TXN-OTHER' })];
    expect(dedupeAgainstPayments(txns, payments)).toHaveLength(0);
  });

  it('NEVER suppresses on shared bookingId alone — separate attempts kept', () => {
    const payments = [pay({ bookingId: 'b1', bookingReference: 'REF1', amount: 500, transactionId: 'CF-1' })];
    const txns = [
      txn({ bookingId: 'b1', bookingReference: 'REF1', amount: 500, transactionId: 'TXN-A' }), // retry, same booking+amount
      txn({ bookingId: 'b1', bookingReference: 'REF1', amount: 250, transactionId: 'TXN-B' }), // partial payment
    ];
    expect(dedupeAgainstPayments(txns, payments)).toHaveLength(2);
  });

  it('NEVER suppresses on shared reference+amount alone', () => {
    const payments = [pay({ bookingReference: 'REF1', amount: 500, transactionId: 'CF-1' })];
    const txns = [txn({ bookingReference: 'REF1', amount: 500, transactionId: 'TXN-A' })];
    expect(dedupeAgainstPayments(txns, payments)).toHaveLength(1);
  });

  it('keeps refunds and unrelated ledger rows', () => {
    const payments = [pay({ bookingId: 'b1', orderId: 'ORD-1' })];
    const txns = [
      txn({ transactionId: 'RF-1', type: 'refund', amount: -100 }),
      txn({ transactionId: 'ADJ-1', type: 'adjustment' }),
    ];
    expect(dedupeAgainstPayments(txns, payments)).toHaveLength(2);
  });
});

describe('transactionDisplayStatus', () => {
  it('maps known payment statuses', () => {
    expect(transactionDisplayStatus('success')).toBe('confirmed');
    expect(transactionDisplayStatus('paid')).toBe('confirmed');
    expect(transactionDisplayStatus('pending')).toBe('payment-pending');
    expect(transactionDisplayStatus('unpaid')).toBe('payment-pending');
    expect(transactionDisplayStatus('failed')).toBe('failed');
    expect(transactionDisplayStatus('cancelled')).toBe('cancelled');
    expect(transactionDisplayStatus('refunded')).toBe('refunded');
    expect(transactionDisplayStatus('refund_initiated')).toBe('refund-pending');
  });

  it('preserves unknown statuses instead of defaulting to pending', () => {
    expect(transactionDisplayStatus('unknown')).toBe('unknown');
    expect(transactionDisplayStatus('under_review')).toBe('unknown');
    expect(transactionDisplayStatus('chargeback_pending_xyz')).toBe('unknown');
    expect(transactionDisplayStatus('')).toBe('unknown');
    expect(transactionDisplayStatus(null)).toBe('unknown');
    expect(transactionDisplayStatus(undefined)).toBe('unknown');
  });
});
