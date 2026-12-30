import { isTripsApiEnabled, tripsPageSize } from '@/config/environment';
import { travelRequest, asString, asNumber, asStringArray } from '@/services/travelHttp';
import type {
  BookingDetail,
  BookingDocumentMeta,
  CabBookingDetail,
  EnquiryDetail,
  EnquiryCategory,
  TripRecord,
} from '@/types/trips';
import { normalizeAccommodationBooking, normalizeCabBooking, normalizeEnquiry } from '@/utils/tripNormalization';
import { advancePage, initialTripPages, mergeUniqueTripRecords, type TripFeedPages } from '@/utils/tripFeed';

/**
 * Phase 11 — My Trips adapters (read-only).
 *
 * Verified contract (backend-test, all ownership-scoped server-side):
 *   GET /api/user/bookings                 → accommodation + package bookings
 *   GET /api/user/cab-bookings             → cab booking/request history
 *   GET /api/traveller/enquiries           → property/package/service enquiries
 *   GET /api/bookings?id=                  → booking detail (owner-checked)
 *   GET /api/user/cab-bookings/[id]        → cab booking detail
 *   GET /api/traveller/enquiries/[cat]/[id]→ enquiry detail (new, sanitized)
 *   GET /api/bookings/[id]/documents       → document metadata (new)
 *
 * Deliberately NOT called:
 *   - PATCH /api/user/cab-bookings (cancellation — Phase 11 is read-only)
 *   - POST /api/package-bookings, /api/payments/*, refunds — blocked upstream
 *   - /api/package-inquiries/[id] reads (unauthenticated PII exposure)
 *
 * Activation: EXPO_PUBLIC_TRIPS_DATA_SOURCE=api + approved origin +
 * authenticated traveller session. Disabled → TravelApiError, screens show
 * an honest unavailable state.
 */

const TRIPS_ENABLED = isTripsApiEnabled();

function enabled(): boolean {
  return TRIPS_ENABLED;
}

export type TripFeed = {
  records: TripRecord[];
  /** Per-source outcomes so the UI can show partial-failure honestly. */
  sources: { bookings: 'ok' | 'error'; cabBookings: 'ok' | 'error'; enquiries: 'ok' | 'error' };
  /** Server-backed pagination state per source (page 1 already fetched). */
  pages: TripFeedPages;
};

const PAGE_SIZE = tripsPageSize();

async function safe<T>(p: Promise<T>): Promise<{ ok: true; value: T } | { ok: false }> {
  try {
    return { ok: true, value: await p };
  } catch {
    return { ok: false };
  }
}

function asArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
}

function paginationOf(value: Record<string, unknown>): { total: number | null; truncated: boolean } {
  const p = value.pagination as Record<string, unknown> | undefined;
  const total = typeof p?.total === 'number' ? p.total : null;
  return { total, truncated: p?.truncated === true };
}

async function fetchBookingsPage(page: number, signal?: AbortSignal) {
  return travelRequest<Record<string, unknown>>(
    enabled(),
    'GET',
    `/api/user/bookings?page=${page}&pageSize=${PAGE_SIZE}`,
    undefined,
    undefined,
    signal
  );
}

async function fetchCabPage(page: number, signal?: AbortSignal) {
  return travelRequest<Record<string, unknown>>(
    enabled(),
    'GET',
    `/api/user/cab-bookings?page=${page}&pageSize=${PAGE_SIZE}`,
    undefined,
    undefined,
    signal
  );
}

async function fetchEnquiriesPage(page: number, signal?: AbortSignal) {
  return travelRequest<Record<string, unknown>>(
    enabled(),
    'GET',
    `/api/traveller/enquiries?category=all&page=${page}&pageSize=${PAGE_SIZE}`,
    undefined,
    undefined,
    signal
  );
}

/**
 * Fetch and merge the traveller's trip history (page 1 of each source).
 * Each source fails independently — one broken endpoint never blanks the
 * whole screen. Pass `prev` pages are ignored; this always starts fresh.
 */
export async function fetchMyTrips(signal?: AbortSignal): Promise<TripFeed> {
  const [bookingsRes, cabRes, enquiryRes] = await Promise.all([
    safe(fetchBookingsPage(1, signal)),
    safe(fetchCabPage(1, signal)),
    safe(fetchEnquiriesPage(1, signal)),
  ]);

  const pages = initialTripPages(PAGE_SIZE);
  const records: TripRecord[] = [];

  if (bookingsRes.ok) {
    const rows = asArray(bookingsRes.value.bookings);
    for (const row of rows) {
      const n = normalizeAccommodationBooking(row);
      if (n) records.push(n);
    }
    pages.bookings = advancePage(pages.bookings, 1, rows.length, paginationOf(bookingsRes.value).total);
  } else {
    pages.bookings = { ...pages.bookings, hasMore: false };
  }

  if (cabRes.ok) {
    const rows = asArray(cabRes.value.bookings);
    for (const row of rows) {
      const n = normalizeCabBooking(row);
      if (n) records.push(n);
    }
    pages.cabBookings = advancePage(pages.cabBookings, 1, rows.length, paginationOf(cabRes.value).total);
  } else {
    pages.cabBookings = { ...pages.cabBookings, hasMore: false };
  }

  if (enquiryRes.ok) {
    const rows = asArray(enquiryRes.value.enquiries);
    for (const row of rows) {
      const n = normalizeEnquiry(row);
      if (n) records.push(n);
    }
    const enqPage = paginationOf(enquiryRes.value);
    pages.enquiries = {
      ...advancePage(pages.enquiries, 1, rows.length, enqPage.total),
      totalBounded: enqPage.truncated,
    };
  } else {
    pages.enquiries = { ...pages.enquiries, hasMore: false };
  }

  records.sort((a, b) => {
    const ta = a.journeyDate ?? a.createdAt ?? '';
    const tb = b.journeyDate ?? b.createdAt ?? '';
    return tb.localeCompare(ta);
  });

  return {
    records,
    sources: {
      bookings: bookingsRes.ok ? 'ok' : 'error',
      cabBookings: cabRes.ok ? 'ok' : 'error',
      enquiries: enquiryRes.ok ? 'ok' : 'error',
    },
    pages,
  };
}

/**
 * Fetch the next page for every source that still has more records.
 * Returns the previous feed merged with new records (deduped by key) and
 * updated page states. Sources that fail keep their previous page state so
 * a later Load More can retry them.
 */
export async function fetchNextTripPage(prev: TripFeed, signal?: AbortSignal): Promise<TripFeed> {
  const jobs: Promise<{ source: keyof TripFeedPages; res: { ok: true; value: Record<string, unknown> } | { ok: false } }>[] = [];
  if (prev.pages.bookings.hasMore) {
    jobs.push(safe(fetchBookingsPage(prev.pages.bookings.nextPage, signal)).then((res) => ({ source: 'bookings' as const, res })));
  }
  if (prev.pages.cabBookings.hasMore) {
    jobs.push(safe(fetchCabPage(prev.pages.cabBookings.nextPage, signal)).then((res) => ({ source: 'cabBookings' as const, res })));
  }
  if (prev.pages.enquiries.hasMore) {
    jobs.push(safe(fetchEnquiriesPage(prev.pages.enquiries.nextPage, signal)).then((res) => ({ source: 'enquiries' as const, res })));
  }
  if (jobs.length === 0) return prev;

  const results = await Promise.all(jobs);
  const pages: TripFeedPages = { ...prev.pages };
  const fresh: TripRecord[] = [];

  for (const { source, res } of results) {
    if (!res.ok) continue;
    const value = res.value;
    const pageState = pages[source];
    const pageFetched = pageState.nextPage;
    let rows: Record<string, unknown>[] = [];
    let total: number | null = null;
    if (source === 'bookings') {
      rows = asArray(value.bookings);
      total = paginationOf(value).total;
      for (const row of rows) {
        const n = normalizeAccommodationBooking(row);
        if (n) fresh.push(n);
      }
    } else if (source === 'cabBookings') {
      rows = asArray(value.bookings);
      total = paginationOf(value).total;
      for (const row of rows) {
        const n = normalizeCabBooking(row);
        if (n) fresh.push(n);
      }
    } else {
      rows = asArray(value.enquiries);
      const enqPage = paginationOf(value);
      total = enqPage.total;
      for (const row of rows) {
        const n = normalizeEnquiry(row);
        if (n) fresh.push(n);
      }
      pages[source] = {
        ...advancePage(pageState, pageFetched, rows.length, total),
        totalBounded: enqPage.truncated || pageState.totalBounded,
      };
      continue;
    }
    pages[source] = advancePage(pageState, pageFetched, rows.length, total);
  }

  const records = mergeUniqueTripRecords(prev.records, fresh);
  records.sort((a, b) => {
    const ta = a.journeyDate ?? a.createdAt ?? '';
    const tb = b.journeyDate ?? b.createdAt ?? '';
    return tb.localeCompare(ta);
  });

  return { ...prev, records, pages };
}

// --- Detail fetchers ---------------------------------------------------------

/** GET /api/bookings?id= — full booking doc + room + property. */
export async function fetchBookingDetail(id: string, signal?: AbortSignal): Promise<BookingDetail> {
  const data = await travelRequest<Record<string, unknown>>(
    enabled(),
    'GET',
    `/api/bookings?id=${encodeURIComponent(id)}`,
    undefined,
    undefined,
    signal
  );
  const b = data as Record<string, unknown>;
  const property = (b.hotel ?? b.homestay ?? {}) as Record<string, unknown>;
  const room = (b.room ?? {}) as Record<string, unknown>;
  return {
    id: asString(b._id) || id,
    bookingReference: asString(b.bookingReference) || undefined,
    propertyName:
      asString(b.propertyName) ||
      asString(property.name) ||
      asString(property.propertyName) ||
      asString(property.hotelName) ||
      undefined,
    propertyType: asString(b.propertyType) || undefined,
    propertyId: asString(b.propertyId ?? b.hotelId ?? b.homestayId) || undefined,
    city: asString(b.city ?? property.city) || undefined,
    checkIn: asString(b.checkIn ?? b.checkin) || undefined,
    checkOut: asString(b.checkOut ?? b.checkout) || undefined,
    nights: asNumber(b.nights) || undefined,
    guests: asNumber(b.guests) || undefined,
    rooms: asNumber(b.rooms) || undefined,
    roomType: asString(b.roomType ?? room.type ?? room.name) || undefined,
    roomName: asString(room.name ?? b.room_name) || undefined,
    basePrice: asNumber(b.basePrice),
    taxes: asNumber(b.taxes),
    platformFee: asNumber(b.platformFee),
    totalAmount: asNumber(b.totalAmount ?? b.totalPrice),
    totalPrice: asNumber(b.totalPrice),
    currency: asString(b.currency) || 'INR',
    bookingStatus: asString(b.bookingStatus) || undefined,
    paymentStatus: asString(b.paymentStatus) || undefined,
    refundStatus: asString(b.refundStatus) || undefined,
    paymentMethod: asString(b.paymentMethod) || undefined,
    createdAt: asString(b.createdAt) || undefined,
    guestName: asString(b.guestName) || undefined,
    guestEmail: asString(b.guestEmail) || undefined,
    guestPhone: asString(b.guestPhone ?? b.guestMobile) || undefined,
    specialRequests: asString(b.specialRequests ?? b.guestMessage) || undefined,
    cancellationReason: asString(b.cancellationReason) || undefined,
    packageId: asString(b.packageId) || undefined,
    packageTitle: asString(b.packageTitle) || undefined,
    accommodationType: asString(b.accommodationType) || undefined,
    budget: asString(b.budget) || undefined,
    modeOfTravel: asString(b.modeOfTravel) || undefined,
    carType: asString(b.carType) || undefined,
    additionalDetails: asString(b.additionalDetails) || undefined,
    propertyImage: typeof b.propertyImage === 'string' ? b.propertyImage : undefined,
    documents: [],
  };
}

/** GET /api/user/cab-bookings/[id] — full cab booking detail. */
export async function fetchCabBookingDetail(id: string, signal?: AbortSignal): Promise<CabBookingDetail> {
  const data = await travelRequest<Record<string, unknown>>(
    enabled(),
    'GET',
    `/api/user/cab-bookings/${encodeURIComponent(id)}`,
    undefined,
    undefined,
    signal
  );
  const b = (data.booking ?? data) as Record<string, unknown>;
  return {
    id: asString(b._id) || id,
    bookingReference: asString(b.bookingReference) || undefined,
    status: asString(b.status) || undefined,
    paymentStatus: asString(b.paymentStatus) || undefined,
    tripType: asString(b.tripType) || undefined,
    vehicleModel: asString(b.vehicleModel) || undefined,
    vehicleCategory: asString(b.vehicleCategory) || undefined,
    vehicleFuelType: asString(b.vehicleFuelType) || undefined,
    vehicleColor: asString(b.vehicleColor) || undefined,
    pickupLocation: asString(b.pickupLocation) || undefined,
    dropoffLocation: asString(b.dropoffLocation) || undefined,
    stops: asStringArray(b.stops),
    pickupAt: asString(b.pickupAt) || undefined,
    returnAt: asString(b.returnAt) || null,
    rentalPackage: asString(b.rentalPackage) || undefined,
    passengers: asNumber(b.passengers) || undefined,
    luggage: asNumber(b.luggage) || undefined,
    distanceKm: asNumber(b.distanceKm),
    fareBase: asNumber(b.fareBase),
    farePerKm: asNumber(b.farePerKm),
    driverAllowance: asNumber(b.driverAllowance),
    roofCarrierFare: asNumber(b.roofCarrierFare),
    governmentTax: asNumber(b.governmentTax),
    governmentTaxPercent: asNumber(b.governmentTaxPercent),
    estimatedFare: asNumber(b.estimatedFare),
    fareCurrency: asString(b.fareCurrency) || 'INR',
    fullName: asString(b.fullName) || undefined,
    email: asString(b.email) || undefined,
    phone: asString(b.phone) || undefined,
    pickupAddress: asString(b.pickupAddress) || undefined,
    dropAddress: asString(b.dropAddress) || undefined,
    specialRequests: asString(b.specialRequests) || undefined,
    createdAt: asString(b.createdAt) || undefined,
  };
}

/** GET /api/traveller/enquiries/[category]/[id] — sanitized detail. */
export async function fetchEnquiryDetail(
  category: EnquiryCategory,
  id: string,
  signal?: AbortSignal
): Promise<EnquiryDetail> {
  const data = await travelRequest<Record<string, unknown>>(
    enabled(),
    'GET',
    `/api/traveller/enquiries/${encodeURIComponent(category)}/${encodeURIComponent(id)}`,
    undefined,
    undefined,
    signal
  );
  const e = (data.enquiry ?? data) as Record<string, unknown>;
  return {
    id: asString(e.id) || id,
    category,
    status: asString(e.status) || undefined,
    createdAt: asString(e.createdAt) || undefined,
    updatedAt: asString(e.updatedAt) || null,
    details: (e.details ?? {}) as Record<string, unknown>,
  };
}

/** GET /api/bookings/[id]/documents — document metadata list. */
export async function fetchBookingDocuments(id: string, signal?: AbortSignal): Promise<BookingDocumentMeta[]> {
  const data = await travelRequest<Record<string, unknown>>(
    enabled(),
    'GET',
    `/api/bookings/${encodeURIComponent(id)}/documents`,
    undefined,
    undefined,
    signal
  );
  const list = Array.isArray(data.documents) ? data.documents : [];
  return list
    .map((d): BookingDocumentMeta | null => {
      const rec = d as Record<string, unknown>;
      const documentId = asString(rec.documentId);
      if (!documentId) return null;
      return {
        documentId,
        documentNumber: asString(rec.documentNumber) || undefined,
        documentType: asString(rec.documentType) || undefined,
        filename: asString(rec.filename) || undefined,
        fileSize: typeof rec.fileSize === 'number' ? rec.fileSize : null,
        generationStatus: asString(rec.generationStatus) || undefined,
        generatedAt: asString(rec.generatedAt) || null,
        issuedAt: asString(rec.issuedAt) || null,
      };
    })
    .filter((d): d is BookingDocumentMeta => d !== null);
}

export const TRIPS_API_ENABLED = TRIPS_ENABLED;
