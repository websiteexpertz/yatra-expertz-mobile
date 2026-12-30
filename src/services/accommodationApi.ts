import { ACCOMMODATION_FIXTURES, fixtureAvailability } from '@/constants/accommodationFixtures';
import { getApiBaseUrl, isAccommodationApiEnabled } from '@/config/environment';
import type {
  AccommodationKind,
  AvailabilityInfo,
  LocationSuggestion,
  PropertyFilters,
  PropertyRoom,
  PropertySummary,
  SortOption,
  StaySearchParams,
} from '@/types/accommodation';
import { fetchWithTimeout } from '@/services/fetchWithTimeout';

/**
 * Typed adapters for the verified accommodation endpoints on the isolated
 * Yatraexpertz backend:
 *   GET /api/hotels[?id&city&state&limit]           → hotel catalog + detail
 *   GET /api/homestays[?id&limit]                  → homestay catalog + detail
 *   GET /api/{hotels|homestays}/{id}/availability  → bookedDates + room info
 *   GET /api/locations?search=                     → location suggestions
 *
 * 'luxury' is a filtered view over the same two catalogs (isLuxury flag) —
 * there is no separate luxury endpoint on the website.
 *
 * Activation: EXPO_PUBLIC_ACCOMMODATION_DATA_SOURCE=api + approved origin.
 * Otherwise deterministic local fixtures (isFixture: true) are returned.
 */

const BASE_URL = getApiBaseUrl();

export const ACCOMMODATION_API_ENABLED = isAccommodationApiEnabled();

export class AccommodationApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'AccommodationApiError';
    this.status = status;
  }
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetchWithTimeout(`${BASE_URL}${path}`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) throw new AccommodationApiError(res.status, `API ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

function resolveImage(path?: unknown): string | undefined {
  if (typeof path !== 'string' || !path) return undefined;
  if (path.startsWith('http')) return path;
  return `${BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item : asString((item as Record<string, unknown>)?.name)))
    .filter(Boolean);
}

function asNumber(value: unknown): number | undefined {
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function collectImages(...values: unknown[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    if (Array.isArray(value)) {
      for (const item of value) {
        const url =
          typeof item === 'string' ? item : asString((item as Record<string, unknown>)?.url ?? (item as Record<string, unknown>)?.image);
        const resolved = resolveImage(url);
        if (resolved) out.push(resolved);
      }
    } else {
      const resolved = resolveImage(value);
      if (resolved) out.push(resolved);
    }
  }
  return [...new Set(out)].slice(0, 12);
}

function normalizeRoom(raw: unknown, index: number): PropertyRoom | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = asString(r.id ?? r._id ?? r.roomId) || `room-${index}`;
  const name = asString(r.name ?? r.type ?? r.roomType) || `Room ${index + 1}`;
  const price = asNumber(r.price ?? r.prices ?? r.pricePerNight ?? r.nightlyRate) ?? 0;
  return {
    id,
    name,
    type: asString(r.type ?? r.roomType) || undefined,
    price,
    availability: asNumber(r.availability ?? r.inventory ?? r.units),
    maxGuests: asNumber(r.maxGuests ?? r.occupancy ?? r.guests),
    bedType: asString(r.bedType) || undefined,
    size: asNumber(r.size ?? r.area),
    roomView: asString(r.roomView ?? r.view) || undefined,
    mealPlan: asString(r.mealPlan ?? r.meals) || undefined,
    amenities: asStringList(r.amenities),
    images: collectImages(r.images, r.image),
    blockedDates: Array.isArray(r.blockedDates) ? asStringList(r.blockedDates) : undefined,
    taxesAndFees: asNumber(r.taxesAndFees),
  };
}

/**
 * Normalize a raw /api/hotels or /api/homestays document into PropertySummary.
 * Handles both built-in collection docs and mapped owner-property docs.
 */
export function normalizeProperty(raw: unknown, kind: AccommodationKind): PropertySummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const id = asString(p._id ?? p.id);
  if (!id) return null;

  const rooms = (Array.isArray(p.rooms) ? p.rooms : [])
    .map((r, i) => normalizeRoom(r, i))
    .filter((r): r is PropertyRoom => r !== null);

  const typeLabel = asString(p.type ?? p.propertyType).toLowerCase();
  const bookingType: PropertySummary['bookingType'] =
    kind === 'homestay' || typeLabel === 'homestay' || typeLabel === 'villa' ? 'homestay' : 'hotel';

  const images = collectImages(p.images, p.image, p.photos);
  const price =
    asNumber(p.price) ?? rooms.map((r) => r.price).filter((n) => n > 0).sort((a, b) => a - b)[0] ?? 0;
  const location =
    asString(p.location) ||
    asString(p.address) ||
    [asString(p.city), asString(p.state)].filter(Boolean).join(', ');

  return {
    id,
    kind,
    bookingType,
    name: asString(p.name ?? p.propertyName ?? p.hotelName ?? p.title) || 'Property',
    location,
    city: asString(p.city) || undefined,
    state: asString(p.state) || undefined,
    address: asString(p.address ?? p.fullAddress) || undefined,
    image: images[0],
    images,
    price,
    rating: asNumber(p.rating ?? p.averageRating),
    reviews: asNumber(p.reviews ?? p.reviewCount),
    amenities: asStringList(p.amenities),
    description: asString(p.description ?? p.about ?? p.summary) || undefined,
    propertyType: typeLabel || undefined,
    starCategory: asNumber(p.starCategory ?? p.stars),
    popular: p.popular === true,
    isLuxury: p.isLuxury === true || p.luxury === true,
    maxGuests: asNumber(p.maxGuests ?? p.maxOccupancy ?? p.capacity),
    rooms,
    checkInTime: asString(p.checkInTime ?? p.checkinTime) || undefined,
    checkOutTime: asString(p.checkOutTime ?? p.checkoutTime) || undefined,
    hostName: asString(p.hostName) || undefined,
    source: asString(p.source) || undefined,
    isFixture: false,
  };
}

function endpointFor(kind: AccommodationKind): '/api/hotels' | '/api/homestays' {
  return kind === 'homestay' ? '/api/homestays' : '/api/hotels';
}

/** List properties for a module. Luxury merges both catalogs, flagged only. */
export async function fetchProperties(
  kind: AccommodationKind,
  signal?: AbortSignal
): Promise<PropertySummary[]> {
  if (!ACCOMMODATION_API_ENABLED) {
    return ACCOMMODATION_FIXTURES.filter((p) => p.kind === kind);
  }
  if (kind === 'luxury') {
    const [hotels, homestays] = await Promise.all([
      getJson<unknown[]>('/api/hotels', signal),
      getJson<unknown[]>('/api/homestays', signal),
    ]);
    const all = [
      ...(Array.isArray(hotels) ? hotels : []).map((h) => normalizeProperty(h, 'hotel')),
      ...(Array.isArray(homestays) ? homestays : []).map((h) => normalizeProperty(h, 'homestay')),
    ].filter((p): p is PropertySummary => p !== null);
    return all
      .filter((p) => p.isLuxury)
      .map((p) => ({ ...p, kind: 'luxury' as const }));
  }
  const data = await getJson<unknown[]>(endpointFor(kind), signal);
  const list = Array.isArray(data) ? data : [];
  return list
    .map((p) => normalizeProperty(p, kind))
    .filter((p): p is PropertySummary => p !== null);
}

/** Single property detail. Falls back across catalogs like the backend does. */
export async function fetchProperty(
  kind: AccommodationKind,
  id: string,
  signal?: AbortSignal
): Promise<PropertySummary | null> {
  if (!ACCOMMODATION_API_ENABLED) {
    const fixture = ACCOMMODATION_FIXTURES.find((p) => p.id === id);
    return fixture ? { ...fixture, kind } : null;
  }
  const bookingKind: 'hotel' | 'homestay' = kind === 'homestay' ? 'homestay' : 'hotel';
  const primary = await getJson<unknown>(`${endpointFor(bookingKind)}?id=${encodeURIComponent(id)}`, signal).catch(
    () => null
  );
  let raw = primary;
  if (!raw && bookingKind === 'hotel') {
    raw = await getJson<unknown>(`/api/homestays?id=${encodeURIComponent(id)}`, signal).catch(() => null);
  } else if (!raw) {
    raw = await getJson<unknown>(`/api/hotels?id=${encodeURIComponent(id)}`, signal).catch(() => null);
  }
  const normalized = raw ? normalizeProperty(raw, bookingKind) : null;
  if (!normalized) return null;
  return { ...normalized, kind };
}

/** Server-authoritative availability (booked/blocked dates + room info). */
export async function fetchAvailability(
  kind: AccommodationKind,
  propertyId: string,
  roomId?: string,
  signal?: AbortSignal
): Promise<AvailabilityInfo> {
  const bookingKind: 'hotel' | 'homestay' = kind === 'homestay' ? 'homestay' : 'hotel';
  if (!ACCOMMODATION_API_ENABLED) {
    const fixture = ACCOMMODATION_FIXTURES.find((p) => p.id === propertyId);
    if (!fixture) {
      return { propertyId, status: 'error', nightlyPrice: 0, totalInventory: 0, bookedDates: [], occupancyByDate: {}, rooms: [] };
    }
    return fixtureAvailability(fixture, roomId);
  }
  const qs = roomId ? `?roomId=${encodeURIComponent(roomId)}` : '';
  const data = await getJson<Record<string, unknown>>(
    `${endpointFor(bookingKind)}/${encodeURIComponent(propertyId)}/availability${qs}`,
    signal
  );
  const bookedDates = Array.isArray(data.bookedDates)
    ? (data.bookedDates as unknown[]).map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()
    : [];
  const occupancyByDate: Record<string, number> = {};
  if (data.occupancyByDate && typeof data.occupancyByDate === 'object') {
    for (const [k, v] of Object.entries(data.occupancyByDate as Record<string, unknown>)) {
      const n = Number(v);
      if (Number.isFinite(n)) occupancyByDate[k] = n;
    }
  }
  return {
    propertyId,
    status: 'ok',
    nightlyPrice: Number(data.nightlyPrice) || 0,
    totalInventory: Number(data.totalInventory) || 0,
    bookedDates,
    occupancyByDate,
    rooms: Array.isArray(data.rooms)
      ? (data.rooms as Record<string, unknown>[]).map((r) => ({
          id: String(r.id ?? ''),
          type: asString(r.type) || undefined,
          price: Number(r.price) || 0,
          availability: Number(r.availability) || 0,
        }))
      : [],
  };
}

/** GET /api/locations?search= → unified location suggestions. */
export async function fetchLocationSuggestions(query: string, signal?: AbortSignal): Promise<LocationSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  if (!ACCOMMODATION_API_ENABLED) {
    const lower = q.toLowerCase();
    const names = new Set<string>();
    for (const p of ACCOMMODATION_FIXTURES) {
      for (const candidate of [p.city, p.state, p.location]) {
        if (candidate && candidate.toLowerCase().includes(lower)) names.add(candidate);
      }
    }
    return [...names].slice(0, 8).map((name) => ({
      id: name,
      name,
      kind: name.includes(',') ? 'city' : 'state',
    }));
  }
  const data = await getJson<unknown>(`/api/locations?search=${encodeURIComponent(q)}`, signal).catch(() => null);
  const list = Array.isArray(data) ? data : ((data as Record<string, unknown>)?.locations ?? []);
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => {
      const rec = item as Record<string, unknown>;
      const name = asString(rec.name ?? rec.displayName ?? rec.city ?? rec.state);
      if (!name) return null;
      const type = asString(rec.type).toLowerCase();
      return {
        id: asString(rec._id ?? rec.id) || name,
        name,
        kind: (type === 'city' || type === 'state' || type === 'area' ? type : 'other') as LocationSuggestion['kind'],
      };
    })
    .filter((s): s is LocationSuggestion => s !== null)
    .slice(0, 8);
}

// --- Filtering / sorting (client-side over the fetched catalog, same model
// as the website's search page) ---

export function propertyMatchesDestination(p: PropertySummary, destination?: string): boolean {
  const q = (destination ?? '').trim().toLowerCase();
  if (!q) return true;
  const terms = q.split(',').map((t) => t.trim()).filter(Boolean);
  const haystack = [p.name, p.location, p.city, p.state, p.address]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  // Every comma-separated term must appear somewhere ("goa, india" style).
  return terms.every((t) => haystack.includes(t));
}

export function propertyMatchesStay(p: PropertySummary, search: StaySearchParams): boolean {
  if (!propertyMatchesDestination(p, search.destination)) return false;
  if (search.checkIn && search.checkOut) {
    // Date-level availability is verified per-property via the availability
    // API on the detail screen; listing-level filtering only enforces shape.
    void search.checkIn;
    void search.checkOut;
  }
  return true;
}

export function filterProperties(
  properties: PropertySummary[],
  search: StaySearchParams,
  filters: PropertyFilters
): PropertySummary[] {
  return properties.filter((p) => {
    if (!propertyMatchesStay(p, search)) return false;
    if (filters.minPrice !== undefined && p.price < filters.minPrice) return false;
    if (filters.maxPrice !== undefined && p.price > filters.maxPrice) return false;
    if (filters.minRating !== undefined && (p.rating ?? 0) < filters.minRating) return false;
    const lower = p.amenities.map((a) => a.toLowerCase());
    if (filters.amenities.some((a) => !lower.includes(a.toLowerCase()))) return false;
    return true;
  });
}

export function sortProperties(properties: PropertySummary[], sort: SortOption): PropertySummary[] {
  const list = [...properties];
  switch (sort) {
    case 'price_asc':
      return list.sort((a, b) => a.price - b.price);
    case 'price_desc':
      return list.sort((a, b) => b.price - a.price);
    case 'rating':
      return list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    case 'recommended':
    default:
      return list.sort(
        (a, b) => Number(b.popular) - Number(a.popular) || (b.rating ?? 0) - (a.rating ?? 0)
      );
  }
}

/** Distinct amenity options across a result set (for the filter sheet). */
export function collectAmenities(properties: PropertySummary[]): string[] {
  const set = new Set<string>();
  for (const p of properties) for (const a of p.amenities) set.add(a);
  return [...set].sort((a, b) => a.localeCompare(b));
}

/** Client-side ESTIMATE only — never presented as the payable total. */
export function estimateStayTotal(
  nightlyRate: number,
  nights: number,
  roomCount: number
): number {
  if (!Number.isFinite(nightlyRate) || nightlyRate <= 0) return 0;
  const n = Math.max(0, Math.floor(nights));
  const r = Math.max(1, Math.floor(roomCount));
  return nightlyRate * n * r;
}
