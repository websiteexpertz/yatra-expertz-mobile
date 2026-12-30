import type {
  CabTrip,
  EnquiryTrip,
  AccommodationTrip,
  TripRecord,
  TripService,
} from '@/types/trips';
import { asNumber, asString, resolveMediaUrl } from '@/services/travelHttp';
import { bookingDisplayStatus, enquiryDisplayStatus, paymentOnlyStatus } from '@/utils/tripStatus';

/**
 * Normalizers: raw backend rows → unified TripRecord.
 * Every record keeps its source identity so nothing is fabricated or merged
 * across collections, and raw status strings are preserved verbatim.
 */

function iso(value: unknown): string | undefined {
  if (!value) return undefined;
  const d = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

function dateOnly(value: unknown): string | undefined {
  const s = asString(value);
  if (!s) return undefined;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s.length >= 10 ? s.slice(0, 10) : s;
  return d.toISOString().slice(0, 10);
}

function formatDate(value: unknown): string | undefined {
  const isoStr = iso(value);
  if (!isoStr) return dateOnly(value);
  const d = new Date(isoStr);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function amount(value: unknown, currency?: unknown): { amount?: number; currency?: string } {
  const n = asNumber(value);
  return {
    amount: n !== undefined && n > 0 ? n : undefined,
    currency: asString(currency) || 'INR',
  };
}

function serviceForPropertyType(propertyType?: string): TripService {
  const t = (propertyType ?? '').toLowerCase();
  if (t.includes('hotel')) return 'hotel';
  if (t.includes('package')) return 'package';
  if (t.includes('luxury') || t.includes('villa')) return 'luxury';
  return 'homestay';
}

// --- Accommodation bookings (GET /api/user/bookings rows) -------------------

export function normalizeAccommodationBooking(raw: unknown): AccommodationTrip | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  const id = asString(b._id ?? b.id);
  if (!id) return null;
  const propertyType = asString(b.propertyType) || undefined;
  const service = serviceForPropertyType(propertyType);
  const { amount: amt, currency } = amount(b.totalAmount ?? b.totalPrice, 'INR');
  const checkIn = dateOnly(b.checkIn ?? b.checkin);
  const checkOut = dateOnly(b.checkOut ?? b.checkout);
  const bookingStatus = asString(b.bookingStatus) || undefined;
  const paymentStatus = asString(b.paymentStatus) || undefined;
  const kind: TripRecord['kind'] =
    bookingStatus === 'pending' || paymentStatus === 'unpaid' ? 'request' : 'booking';
  return {
    key: `booking:${id}`,
    source: 'booking',
    sourceId: id,
    kind,
    service,
    title: asString(b.propertyName) || 'Stay booking',
    subtitle: [asString(b.city), asString(b.roomType)].filter(Boolean).join(' · ') || undefined,
    reference: asString(b.bookingId) || asString(b.bookingReference) || undefined,
    destination: asString(b.city) || undefined,
    journeySummary: checkIn && checkOut ? `${formatDate(checkIn)} → ${formatDate(checkOut)}` : undefined,
    journeyDate: checkIn ?? iso(b.createdAt),
    dateRange: { start: checkIn, end: checkOut },
    createdAt: iso(b.createdAt),
    rawBookingStatus: bookingStatus,
    rawPaymentStatus: paymentStatus,
    displayStatus: bookingDisplayStatus(bookingStatus, paymentStatus),
    amount: amt,
    currency,
    image: typeof b.propertyImage === 'string' ? resolveMediaUrl(b.propertyImage) : undefined,
    propertyId: asString(b.propertyId) || undefined,
    propertyType,
    checkIn,
    checkOut,
    guests: asNumber(b.guests) || undefined,
    rooms: asNumber(b.rooms) || undefined,
    roomType: asString(b.roomType) || undefined,
  };
}

// --- Cab bookings/requests (GET /api/user/cab-bookings rows) ----------------

export function normalizeCabBooking(raw: unknown): CabTrip | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  const id = asString(c._id ?? c.id);
  if (!id) return null;
  const { amount: amt, currency } = amount(c.estimatedFare, c.fareCurrency);
  const pickup = asString(c.pickupLocation);
  const dropoff = asString(c.dropoffLocation);
  const vehicle = [asString(c.vehicleModel) || asString(c.vehicleCategory), asString(c.vehicleCategory)]
    .filter(Boolean)
    .filter((v, i, arr) => arr.indexOf(v) === i)
    .join(' ');
  const status = asString(c.status);
  const payment = asString(c.paymentStatus);
  const kind: TripRecord['kind'] =
    status === 'confirmed' || status === 'completed' ? 'booking' : 'request';
  return {
    key: `cabBooking:${id}`,
    source: 'cabBooking',
    sourceId: id,
    kind,
    service: 'cab',
    title: vehicle || 'Cab booking',
    subtitle: pickup && dropoff ? `${pickup} → ${dropoff}` : undefined,
    reference: asString(c.bookingReference) || undefined,
    journeySummary: pickup && dropoff ? `${pickup} → ${dropoff}` : undefined,
    journeyDate: iso(c.pickupAt) ?? iso(c.createdAt),
    dateRange: { start: iso(c.pickupAt), end: iso(c.returnAt) ?? undefined },
    createdAt: iso(c.createdAt),
    rawBookingStatus: status || undefined,
    rawPaymentStatus: payment || undefined,
    displayStatus: bookingDisplayStatus(status, payment || 'unpaid'),
    amount: amt,
    currency,
    pickupLocation: pickup || undefined,
    dropoffLocation: dropoff || undefined,
    pickupAt: iso(c.pickupAt),
    vehicleCategory: asString(c.vehicleCategory) || asString(c.vehicleModel) || undefined,
    passengers: asNumber(c.passengers) || undefined,
    tripType: asString(c.tripType) || undefined,
  };
}

// --- Enquiries (GET /api/traveller/enquiries rows) --------------------------

const SERVICE_TYPE_LABEL: Record<string, TripService> = {
  flight: 'flight',
  flights: 'flight',
  bus: 'bus',
  buses: 'bus',
  train: 'service',
  trains: 'service',
  visa: 'service',
  insurance: 'service',
  other: 'service',
};

export function normalizeEnquiry(raw: unknown): EnquiryTrip | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Record<string, unknown>;
  const id = asString(e.id ?? e._id);
  if (!id) return null;
  const category = (asString(e.category) || 'service').toLowerCase();
  const enquiryCategory =
    category === 'property' || category === 'package' ? category : 'service';

  let service: TripService;
  let title: string;
  let subtitle: string | undefined;
  let journeySummary: string | undefined;
  let journeyDate: string | undefined;
  const status = asString(e.status) || 'pending';

  if (enquiryCategory === 'property') {
    service = 'property-enquiry';
    title = asString(e.propertyName) || 'Property enquiry';
    subtitle = asString(e.propertyName) ? 'Stay enquiry' : undefined;
    const ci = dateOnly(e.checkInDate);
    const co = dateOnly(e.checkOutDate);
    journeySummary = ci && co ? `${formatDate(ci)} → ${formatDate(co)}` : undefined;
    journeyDate = ci ?? iso(e.createdAt);
  } else if (enquiryCategory === 'package') {
    service = 'package';
    title = asString(e.packageTitle) || 'Package enquiry';
    subtitle = 'Holiday package enquiry';
    journeyDate = iso(e.startDate) ?? iso(e.createdAt);
  } else {
    const serviceType = asString(e.serviceType).toLowerCase();
    service = SERVICE_TYPE_LABEL[serviceType] ?? 'service';
    const summary = (e.summary ?? {}) as Record<string, unknown>;
    const from = asString(summary.from);
    const to = asString(summary.to);
    const kindLabel =
      service === 'flight' ? 'Flight' : service === 'bus' ? 'Bus' : 'Service';
    title = `${kindLabel} enquiry`;
    subtitle = [from, to].filter(Boolean).join(' → ') || undefined;
    journeySummary = from && to ? `${from} → ${to}` : undefined;
    journeyDate = iso(summary.departureDate) ?? iso(e.createdAt);
  }

  return {
    key: `enquiry:${enquiryCategory}:${id}`,
    source: 'enquiry',
    sourceId: id,
    kind: 'enquiry',
    service,
    enquiryCategory,
    title,
    subtitle,
    reference: asString(e.reference) || undefined,
    journeySummary,
    journeyDate: journeyDate ?? iso(e.createdAt),
    dateRange: { start: journeyDate },
    createdAt: iso(e.createdAt),
    rawEnquiryStatus: status,
    displayStatus: enquiryDisplayStatus(status),
    details: {
      ...(enquiryCategory === 'property'
        ? {
            propertyName: asString(e.propertyName) || undefined,
            propertyId: asString(e.propertyId) || undefined,
            checkInDate: dateOnly(e.checkInDate),
            checkOutDate: dateOnly(e.checkOutDate),
            guestCount: asNumber(e.guestCount) || undefined,
          }
        : {}),
      ...(enquiryCategory === 'package'
        ? {
            packageTitle: asString(e.packageTitle) || undefined,
            packageId: asString(e.packageId) || undefined,
            startDate: dateOnly(e.startDate),
            travellers: asNumber(e.travellers) || undefined,
          }
        : {}),
      ...(enquiryCategory === 'service'
        ? {
            serviceType: asString(e.serviceType) || undefined,
            summary: (e.summary ?? undefined) as Record<string, unknown> | undefined,
          }
        : {}),
    },
  };
}

/** Merge all sources into one chronologically sorted list (newest first). */
export function mergeTripRecords(
  bookings: TripRecord[],
  cabBookings: TripRecord[],
  enquiries: TripRecord[]
): TripRecord[] {
  const all = [...bookings, ...cabBookings, ...enquiries];
  all.sort((a, b) => {
    const ta = a.journeyDate ?? a.createdAt ?? '';
    const tb = b.journeyDate ?? b.createdAt ?? '';
    return tb.localeCompare(ta);
  });
  return all;
}

export { paymentOnlyStatus };
