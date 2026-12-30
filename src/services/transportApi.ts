import { Platform } from 'react-native';

import { getApiBaseUrl, isTransportApiEnabled } from '@/config/environment';
import { getAccessToken } from '@/services/sessionManager';
import type {
  BusEnquiryDraft,
  TravellerServiceEnquiry,
  CabBookingRequest,
  CabRouteEstimate,
  CabTripDetails,
  CabVehicle,
  EnquiryContact,
  FlightEnquiryDraft,
  RailwayCapabilities,
  RailwaySchedule,
  RailwaySearchResult,
  RailwayStation,
  RailwayTrainSummary,
  TransportEnquiryResult,
  TransportKind,
} from '@/types/transport';
import { fetchWithTimeout } from '@/services/fetchWithTimeout';

/**
 * Phase 9 transportation adapters — verified contract only.
 *
 *   POST /api/service-bookings   → flight/bus enquiry (pending, no inventory)
 *   GET  /api/cabs               → available vehicle catalog + fare fields
 *   POST /api/cab-route          → distance/duration estimate (OSRM)
 *   POST /api/cab-bookings       → pending, unpaid booking REQUEST
 *   GET  /api/cab-bookings?id=   → guest read via X-Cab-Booking-Token
 *   GET  /api/railways/*         → station/train/schedule information
 *
 * Deliberately NOT called:
 *   - /api/payments/* (no payment collection in Phase 9)
 *   - train serviceType on /api/service-bookings (rejected server-side —
 *     trains are information-only)
 *   - live train status (endpoint honestly returns 503)
 *
 * Activation: EXPO_PUBLIC_TRANSPORT_DATA_SOURCE=api + approved origin.
 * When disabled every function throws TransportApiError — screens render
 * an honest "not configured" state instead of fixture data.
 */

const BASE_URL = getApiBaseUrl();

export const TRANSPORT_API_ENABLED = isTransportApiEnabled();

export class TransportApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'TransportApiError';
    this.status = status;
    this.code = code;
  }
}

function clientHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    Accept: 'application/json',
    'X-Client-Platform': Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
    ...extra,
  };
}

async function transportRequest<T>(
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
  signal?: AbortSignal
): Promise<T> {
  if (!TRANSPORT_API_ENABLED) {
    throw new TransportApiError(0, 'Transportation API is not configured for this build.');
  }
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new TransportApiError(0, 'Invalid API path');
  }
  const accessToken = getAccessToken();
  const res = await fetchWithTimeout(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...clientHeaders(headers),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });
  let data: Record<string, unknown> | null = null;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const errObj = data?.error;
    const message =
      typeof errObj === 'string'
        ? errObj
        : errObj && typeof errObj === 'object' && typeof (errObj as { message?: unknown }).message === 'string'
          ? (errObj as { message: string }).message
          : `Request failed (${res.status})`;
    const code =
      errObj && typeof errObj === 'object' && typeof (errObj as { code?: unknown }).code === 'string'
        ? (errObj as { code: string }).code
        : undefined;
    throw new TransportApiError(res.status, message, code);
  }
  return data as T;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

// --- Enquiries (flights / buses) -------------------------------------------

function enquiryPayload(kind: 'flight' | 'bus', draft: FlightEnquiryDraft | BusEnquiryDraft, contact: EnquiryContact, clientRequestId: string) {
  const base = {
    serviceType: kind,
    fullName: contact.fullName,
    email: contact.email,
    mobile: contact.mobile,
    consent: true,
    // Mirrors the website form's agreeContact checkbox for field parity;
    // the backend contract key remains `consent`.
    agreeContact: true,
    clientRequestId,
  };
  if (kind === 'flight') {
    const f = draft as FlightEnquiryDraft;
    return {
      ...base,
      tripType: f.tripType,
      from: f.from,
      to: f.to,
      departureCity: f.from,
      destinationCity: f.to,
      departureDate: f.departureDate,
      returnDate: f.tripType === 'round' ? f.returnDate : '',
      travelClass: f.travelClass,
      flightClass: f.travelClass,
      adults: f.adults,
      children: f.children,
      infants: f.infants,
      preferredAirline: f.preferredAirline,
      preferredAirlines: f.preferredAirline,
      mealPreference: f.mealPreference,
      message: f.message,
    };
  }
  const b = draft as BusEnquiryDraft;
  return {
    ...base,
    tripType: b.tripType,
    from: b.from,
    to: b.to,
    fromCity: b.from,
    toCity: b.to,
    departureDate: b.departureDate,
    returnDate: b.tripType === 'round' ? b.returnDate : '',
    journeyDate: b.departureDate,
    busType: b.busType,
    passengers: b.passengers,
    totalPassengers: b.passengers,
    preferredOperator: b.preferredOperator,
    message: b.message,
  };
}

/**
 * Submit a flight or bus enquiry. Creates a pending service-bookings
 * record only — no fare, seat or ticket is produced. The backend
 * deduplicates on clientRequestId, so retries are safe.
 */
export async function submitTransportEnquiry(
  kind: Extract<TransportKind, 'flight' | 'bus'>,
  draft: FlightEnquiryDraft | BusEnquiryDraft,
  contact: EnquiryContact,
  clientRequestId: string,
  signal?: AbortSignal
): Promise<TransportEnquiryResult> {
  const data = await transportRequest<Record<string, unknown>>(
    'POST',
    '/api/service-bookings',
    enquiryPayload(kind, draft, contact, clientRequestId),
    undefined,
    signal
  );
  return {
    bookingId: asString(data.bookingId) || asString(data._id),
    deduplicated: data.deduplicated === true,
  };
}

/**
 * GET /api/traveller/enquiries?category=service — the signed-in traveller's
 * flight/bus enquiry history. Read-only; requires a traveller session.
 */
export async function fetchTravellerServiceEnquiries(
  pageSize = 20,
  signal?: AbortSignal
): Promise<TravellerServiceEnquiry[]> {
  const data = await transportRequest<Record<string, unknown>>(
    'GET',
    `/api/traveller/enquiries?category=service&pageSize=${pageSize}`,
    undefined,
    undefined,
    signal
  );
  const list = Array.isArray(data.enquiries) ? data.enquiries : [];
  return list
    .map((item): TravellerServiceEnquiry | null => {
      if (!item || typeof item !== 'object') return null;
      const e = item as Record<string, unknown>;
      const id = asString(e.id ?? e._id);
      if (!id) return null;
      const summary = (e.summary ?? null) as Record<string, unknown> | null;
      return {
        id,
        category: 'service',
        serviceType: asString(e.serviceType) || null,
        reference: asString(e.reference) || undefined,
        status: asString(e.status) || undefined,
        summary: summary
          ? {
              fullName: asString(summary.fullName) || null,
              from: asString(summary.from) || null,
              to: asString(summary.to) || null,
              departureDate: asString(summary.departureDate) || null,
              travelClass: asString(summary.travelClass) || null,
            }
          : null,
        createdAt: asString(e.createdAt) || undefined,
      };
    })
    .filter((e): e is TravellerServiceEnquiry => e !== null);
}

// --- Cabs ------------------------------------------------------------------

function normalizeCab(raw: unknown): CabVehicle | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  const id = asString(c._id ?? c.id);
  if (!id) return null;
  return {
    id,
    model: asString(c.model ?? c.vehicleModel ?? c.name) || 'Vehicle',
    category: asString(c.category ?? c.vehicleCategory) || 'Cab',
    fuelType: asString(c.fuelType),
    color: asString(c.color),
    seats: asNumber(c.seats) || 4,
    luggageCapacity: asNumber(c.luggageCapacity) || 2,
    baseFare: asNumber(c.baseFare),
    perKmRate: asNumber(c.perKmRate),
    taxPercent: asNumber(c.taxPercent),
    driverAllowance: asNumber(c.driverAllowance),
    roofCarrierAvailable: c.roofCarrierAvailable === true,
    image: asString(c.image) || undefined,
  };
}

/** GET /api/cabs — available fleet with server fare fields. */
export async function fetchCabFleet(signal?: AbortSignal): Promise<CabVehicle[]> {
  const data = await transportRequest<unknown[]>('GET', '/api/cabs', undefined, undefined, signal);
  const list = Array.isArray(data) ? data : [];
  return list.map(normalizeCab).filter((c): c is CabVehicle => c !== null);
}

/** POST /api/cab-route — distance/duration estimate for a trip. */
export async function fetchCabRoute(
  pickupLocation: string,
  dropoffLocation: string,
  stops: string[] = [],
  signal?: AbortSignal
): Promise<CabRouteEstimate> {
  const data = await transportRequest<Record<string, unknown>>(
    'POST',
    '/api/cab-route',
    { pickupLocation, dropoffLocation, stops },
    undefined,
    signal
  );
  return {
    distanceKm: asNumber(data.distanceKm),
    durationMinutes: asNumber(data.durationMinutes),
  };
}

export type CabBookingInput = {
  cabId: string;
  pickupLocation: string;
  dropoffLocation: string;
  details: CabTripDetails;
  contact: { fullName: string; phone: string; email: string };
  pickupAddress?: string;
  dropAddress?: string;
};

/**
 * POST /api/cab-bookings — creates a PENDING, UNPAID booking request.
 * Returns the booking reference plus the guest-scoped cabAccessToken
 * (held in memory by TransportDraftContext — never persisted).
 */
export async function createCabBookingRequest(input: CabBookingInput, signal?: AbortSignal): Promise<CabBookingRequest> {
  const { details, contact } = input;
  const body: Record<string, unknown> = {
    cabId: input.cabId,
    pickupLocation: input.pickupLocation,
    dropoffLocation: input.dropoffLocation,
    pickupDate: details.pickupDate,
    pickupTime: details.pickupTime,
    tripType: details.tripType,
    passengers: details.passengers,
    luggage: details.luggage,
    stops: details.stops,
    roofCarrier: details.roofCarrier,
    specialRequests: details.specialRequests,
    fullName: contact.fullName,
    phone: contact.phone,
    email: contact.email,
    ...(input.pickupAddress ? { pickupAddress: input.pickupAddress } : {}),
    ...(input.dropAddress ? { dropAddress: input.dropAddress } : {}),
  };
  if (details.tripType === 'round-trip') {
    body.returnDate = details.returnDate;
    if (details.returnTime) body.returnTime = details.returnTime;
  }
  if (details.tripType === 'hourly-rental') {
    body.rentalPackage = details.specialRequests || '4 hours / 40 km';
  }

  const data = await transportRequest<Record<string, unknown>>(
    'POST',
    '/api/cab-bookings',
    body,
    undefined,
    signal
  );
  return {
    bookingId: asString(data.bookingId),
    bookingReference: asString(data.bookingReference),
    status: 'pending',
    paymentStatus: 'unpaid',
    estimatedFare: asNumber(data.estimatedFare),
    cabAccessToken: asString(data.cabAccessToken) || undefined,
  };
}

/** GET /api/cab-bookings?id=… — guest read with X-Cab-Booking-Token. */
export async function fetchCabBookingRequest(
  bookingId: string,
  cabAccessToken: string,
  signal?: AbortSignal
): Promise<Record<string, unknown>> {
  const data = await transportRequest<Record<string, unknown>>(
    'GET',
    `/api/cab-bookings?id=${encodeURIComponent(bookingId)}`,
    undefined,
    { 'X-Cab-Booking-Token': cabAccessToken },
    signal
  );
  return (data.booking as Record<string, unknown>) ?? data;
}

// --- Location suggestions (shared /api/locations endpoint) -------------------

export type TransportSuggestion = { id: string; label: string; detail?: string };

/** GET /api/locations?search= — city/region suggestions for flight/bus fields. */
export async function fetchLocationSuggestions(query: string, signal?: AbortSignal): Promise<TransportSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const data = await transportRequest<unknown>(
    'GET',
    `/api/locations?search=${encodeURIComponent(q)}`,
    undefined,
    undefined,
    signal
  ).catch(() => null);
  if (!data) return [];
  const list = Array.isArray(data) ? data : ((data as Record<string, unknown>).locations ?? []);
  if (!Array.isArray(list)) return [];
  return list
    .map((item): TransportSuggestion | null => {
      const rec = item as Record<string, unknown>;
      const name = asString(rec.name ?? rec.displayName ?? rec.city);
      if (!name) return null;
      return {
        id: asString(rec._id ?? rec.id) || name,
        label: name,
        detail: asString(rec.state ?? rec.country) || undefined,
      };
    })
    .filter((s): s is TransportSuggestion => s !== null)
    .slice(0, 8);
}

// --- Railways ---------------------------------------------------------------

function normalizeStation(raw: unknown): RailwayStation | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const code = asString(s.code ?? s.stationCode);
  const name = asString(s.name ?? s.stationName);
  if (!code && !name) return null;
  return { code: code || name, name: name || code, city: asString(s.city) || undefined };
}

export async function fetchRailwayCapabilities(signal?: AbortSignal): Promise<RailwayCapabilities | null> {
  const data = await transportRequest<Record<string, unknown>>(
    'GET',
    '/api/railways/capabilities',
    undefined,
    undefined,
    signal
  ).catch(() => null);
  if (!data) return null;
  const dataset = (data.dataset ?? data) as Record<string, unknown>;
  const liveTracking = (data.liveTracking ?? {}) as Record<string, unknown>;
  return {
    dataset: {
      datasetEnabled: dataset.datasetEnabled === true,
      dataVersion: asString(dataset.dataVersion) || undefined,
      stationSearch: dataset.stationSearchEnabled === true,
      trainSearch: dataset.trainSearchEnabled === true,
      routeSearch: dataset.routeSearchEnabled === true,
      schedule: dataset.scheduleEnabled === true,
      verifiedClasses: dataset.verifiedClasses === true || (data.verifiedClasses as Record<string, unknown> | undefined)?.enabled === true,
      liveTracking: liveTracking.enabled === true,
      sourceUpdatedAt: asString(dataset.sourceUpdatedAt) || undefined,
      disclaimer: asString(dataset.disclaimer) || undefined,
    },
  };
}

/** GET /api/railways/stations?q= — station autocomplete (≤12 results). */
export async function searchRailwayStations(query: string, signal?: AbortSignal): Promise<RailwayStation[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const data = await transportRequest<Record<string, unknown>>(
    'GET',
    `/api/railways/stations?q=${encodeURIComponent(q)}`,
    undefined,
    undefined,
    signal
  );
  const list = Array.isArray(data.stations) ? data.stations : [];
  return list.map(normalizeStation).filter((s): s is RailwayStation => s !== null);
}

function normalizeTrainSummary(raw: unknown): RailwayTrainSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  const trainNumber = asString(t.trainNumber ?? t.number);
  if (!trainNumber) return null;
  const boarding = (t.boardingStation ?? {}) as Record<string, unknown>;
  const dest = (t.destinationStation ?? {}) as Record<string, unknown>;
  return {
    trainNumber,
    trainName: asString(t.trainName ?? t.name) || undefined,
    fromStation: asString(boarding.name ?? t.fromStation) || undefined,
    toStation: asString(dest.name ?? t.toStation) || undefined,
    fromCode: asString(boarding.code ?? t.fromCode) || undefined,
    toCode: asString(dest.code ?? t.toCode) || undefined,
    departureTime: asString(boarding.departureTime ?? t.departureTime) || undefined,
    arrivalTime: asString(dest.arrivalTime ?? t.arrivalTime) || undefined,
    duration: asString(t.durationDisplay ?? t.duration) || undefined,
    classes: Array.isArray(t.availableClasses)
      ? (t.availableClasses as unknown[]).map((c) => ({ cls: asString(c) })).filter((c) => c.cls)
      : undefined,
    dataType: asString(t.dataType) || undefined,
  };
}

/**
 * GET /api/railways/search?srcStn&destStn&date — scheduled timetable search
 * on the labelled synthetic dataset. Throws TransportApiError with the
 * server's honest error code when stations are outside the dataset.
 */
export async function searchTrainsBetweenStations(
  srcCode: string,
  destCode: string,
  dateISO: string,
  signal?: AbortSignal
): Promise<RailwaySearchResult> {
  const data = await transportRequest<Record<string, unknown>>(
    'GET',
    `/api/railways/search?srcStn=${encodeURIComponent(srcCode)}&destStn=${encodeURIComponent(destCode)}&date=${encodeURIComponent(dateISO)}`,
    undefined,
    undefined,
    signal
  );
  const inner = (data.data ?? data) as Record<string, unknown>;
  const list = Array.isArray(inner.trains) ? inner.trains : [];
  return {
    trains: list.map(normalizeTrainSummary).filter((t): t is RailwayTrainSummary => t !== null),
    date: asString(inner.date) || dateISO,
  };
}

function normalizeScheduleStop(raw: unknown): import('@/types/transport').RailwayScheduleStop | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  return {
    stationCode: asString(s.stationCode) || undefined,
    stationName: asString(s.stationName) || undefined,
    arrival: asString(s.scheduledArrival ?? s.arrival) || undefined,
    departure: asString(s.scheduledDeparture ?? s.departure) || undefined,
    dayOffset: typeof s.day === 'number' ? s.day : typeof s.arrivalDayOffset === 'number' ? s.arrivalDayOffset : undefined,
    distance: asNumber(s.distanceKm) || undefined,
  };
}

/** GET /api/railways/trains/:num/schedule?date= — ordered stop list. */
export async function fetchTrainSchedule(
  trainNumber: string,
  dateISO: string,
  signal?: AbortSignal
): Promise<RailwaySchedule> {
  const data = await transportRequest<Record<string, unknown>>(
    'GET',
    `/api/railways/trains/${encodeURIComponent(trainNumber)}/schedule?date=${encodeURIComponent(dateISO)}`,
    undefined,
    undefined,
    signal
  );
  const inner = (data.data ?? data) as Record<string, unknown>;
  const origin = (inner.origin ?? {}) as Record<string, unknown>;
  const destination = (inner.destination ?? {}) as Record<string, unknown>;
  const stops = Array.isArray(inner.stops) ? inner.stops : [];
  return {
    trainNumber: asString(inner.trainNumber) || trainNumber,
    trainName: asString(inner.trainName) || undefined,
    runsOnDays: asString(inner.runningDays) || undefined,
    fromStation: asString(origin.name) || undefined,
    toStation: asString(destination.name) || undefined,
    stops: stops
      .map(normalizeScheduleStop)
      .filter((s): s is NonNullable<typeof s> => s !== null),
  };
}

/**
 * GET /api/railways/trains/:num/status — live tracking.
 * The isolated backend has no railway provider configured and honestly
 * returns 503 RAILWAY_API_NOT_CONFIGURED; callers must surface that.
 */
export async function fetchTrainLiveStatus(trainNumber: string, signal?: AbortSignal): Promise<never> {
  await transportRequest<Record<string, unknown>>(
    'GET',
    `/api/railways/trains/${encodeURIComponent(trainNumber)}/status`,
    undefined,
    undefined,
    signal
  );
  throw new TransportApiError(0, 'Unexpected response');
}
