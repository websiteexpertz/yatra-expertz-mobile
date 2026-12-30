import { isEventsApiEnabled } from '@/config/environment';
import {
  asNumber,
  asString,
  asStringArray,
  resolveMediaUrl,
  travelRequest,
  TravelApiError,
} from '@/services/travelHttp';
import type {
  DestinationExperience,
  EventStatus,
  ExperiencesResult,
  TravelEvent,
} from '@/types/events';

/**
 * Phase 10 event & experience adapters — verified contract only.
 *
 *   GET /api/events                      → active events array
 *   GET /api/events?id=                  → single event (ObjectId or string id)
 *   GET /api/destination-experiences     → published entries for a resolved
 *                                          location (?location= or explicit
 *                                          stateId/cityId + destinationLevel)
 *
 * Both catalogs are INFORMATION-ONLY: no registration, ticketing or booking
 * endpoint exists upstream, and none is called here.
 *
 * Activation: EXPO_PUBLIC_EVENTS_DATA_SOURCE=api + approved origin.
 */

export const EVENTS_API_ENABLED = isEventsApiEnabled();
export { TravelApiError };

// --- Events ------------------------------------------------------------------

export function normalizeEvent(raw: unknown): TravelEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Record<string, unknown>;
  const id = asString(e._id ?? e.id);
  const name = asString(e.eventName ?? e.name ?? e.title);
  if (!id || !name) return null;
  const locations = Array.isArray(e.locations)
    ? e.locations
        .map((l): { city?: string; state?: string } | null => {
          if (!l || typeof l !== 'object') return null;
          const rec = l as Record<string, unknown>;
          const city = asString(rec.city);
          const state = asString(rec.state);
          return city || state ? { city: city || undefined, state: state || undefined } : null;
        })
        .filter((l): l is { city?: string; state?: string } => l !== null)
    : undefined;
  return {
    id,
    name,
    description: asString(e.description) || undefined,
    location: asString(e.location) || undefined,
    state: asString(e.state) || undefined,
    city: asString(e.city) || undefined,
    locations: locations?.length ? locations : undefined,
    startDate: asString(e.startDate) || undefined,
    endDate: asString(e.endDate) || undefined,
    profileImage: resolveMediaUrl(asString(e.profileImage)) ?? undefined,
    gallery: asStringArray(e.galleryImages).map(resolveMediaUrl).filter((u): u is string => !!u),
    organizer: asString(e.organizer) || undefined,
    category: asString(e.category) || undefined,
    ticketPrice: asNumber(e.ticketPrice),
    registrationUrl: asString(e.registrationLink) || undefined,
  };
}

/**
 * Lifecycle derived ONLY from authoritative dates — an event with missing
 * dates is treated as upcoming-but-unverified for display ordering, and the
 * UI shows dates honestly rather than guessing.
 */
export function eventStatus(ev: TravelEvent, now: Date = new Date()): EventStatus {
  const start = ev.startDate ? Date.parse(ev.startDate) : NaN;
  const end = ev.endDate ? Date.parse(ev.endDate) : NaN;
  if (Number.isNaN(start) && Number.isNaN(end)) return 'upcoming';
  const endTime = Number.isNaN(end) ? start : end;
  const startTime = Number.isNaN(start) ? end : start;
  if (endTime < now.getTime()) return 'past';
  if (startTime <= now.getTime()) return 'ongoing';
  return 'upcoming';
}

/** GET /api/events — active events (backend filters active:true). */
export async function fetchEvents(limit = 50, signal?: AbortSignal): Promise<TravelEvent[]> {
  const data = await travelRequest<unknown>(
    EVENTS_API_ENABLED,
    'GET',
    `/api/events?limit=${Math.min(Math.max(limit, 1), 50)}`,
    undefined,
    undefined,
    signal
  );
  const list = Array.isArray(data) ? data : [];
  return list.map(normalizeEvent).filter((e): e is TravelEvent => e !== null);
}

/** GET /api/events?id= — single event by id (path alternative not exposed). */
export async function fetchEvent(id: string, signal?: AbortSignal): Promise<TravelEvent | null> {
  if (!id.trim()) return null;
  const data = await travelRequest<unknown>(
    EVENTS_API_ENABLED,
    'GET',
    `/api/events?id=${encodeURIComponent(id)}`,
    undefined,
    undefined,
    signal
  );
  return normalizeEvent(data);
}

// --- Destination experiences -------------------------------------------------

const EXPERIENCE_CATEGORY_LABELS: Record<string, string> = {
  things_to_do: 'Things to do',
  cafes_restaurants: 'Cafés & restaurants',
  attractions: 'Attractions',
  shopping: 'Shopping',
};

export function experienceCategoryLabel(category?: string): string {
  if (!category) return 'Experience';
  return EXPERIENCE_CATEGORY_LABELS[category] ?? category.replace(/_/g, ' ');
}

export function normalizeExperience(raw: unknown): DestinationExperience | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Record<string, unknown>;
  const id = asString(e._id ?? e.id);
  const title = asString(e.title ?? e.name);
  if (!id || !title) return null;
  const details: Record<string, string> = {};
  if (e.categoryDetails && typeof e.categoryDetails === 'object') {
    for (const [k, v] of Object.entries(e.categoryDetails as Record<string, unknown>)) {
      const s = asString(v);
      if (s) details[k] = s;
    }
  }
  return {
    id,
    destinationLevel: e.destinationLevel === 'city' ? 'city' : 'state',
    countryName: asString(e.countryName) || undefined,
    stateName: asString(e.stateName) || undefined,
    cityName: asString(e.cityName) || undefined,
    category: asString(e.category) || 'things_to_do',
    title,
    slug: asString(e.slug) || undefined,
    coverImage: resolveMediaUrl(asString(e.coverImage)) ?? undefined,
    gallery: asStringArray(e.galleryImages).map(resolveMediaUrl).filter((u): u is string => !!u),
    shortDescription: asString(e.shortDescription) || undefined,
    detailedDescription: asString(e.detailedDescription) || undefined,
    address: asString(e.address) || undefined,
    googleMapsUrl: asString(e.googleMapsUrl) || undefined,
    categoryDetails: Object.keys(details).length ? details : undefined,
    isFeatured: e.isFeatured === true,
  };
}

/**
 * GET /api/destination-experiences?location= — resolves a free-text
 * location ("Jaipur, Rajasthan") to published entries. Unresolvable
 * locations return an empty result honestly.
 */
export async function fetchExperiences(
  location: string,
  category?: string,
  signal?: AbortSignal
): Promise<ExperiencesResult> {
  const params = new URLSearchParams();
  const loc = location.trim();
  if (loc) params.set('location', loc);
  if (category) params.set('category', category);
  const data = await travelRequest<Record<string, unknown>>(
    EVENTS_API_ENABLED,
    'GET',
    `/api/destination-experiences?${params.toString()}`,
    undefined,
    undefined,
    signal
  );
  const resolvedRaw = (data.resolved ?? null) as Record<string, unknown> | null;
  return {
    resolved: resolvedRaw
      ? {
          destinationLevel: resolvedRaw.destinationLevel === 'city' ? 'city' : 'state',
          label: asString(resolvedRaw.label) || loc,
        }
      : null,
    entries: (Array.isArray(data.entries) ? data.entries : [])
      .map(normalizeExperience)
      .filter((e): e is DestinationExperience => e !== null),
  };
}

/** Location autocomplete for the experiences picker (shared /api/locations). */
export async function searchTravelLocations(query: string, signal?: AbortSignal): Promise<{ id: string; label: string; detail?: string }[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const data = await travelRequest<unknown>(
    EVENTS_API_ENABLED,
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
    .map((item): { id: string; label: string; detail?: string } | null => {
      const rec = item as Record<string, unknown>;
      const name = asString(rec.name ?? rec.displayName ?? rec.city);
      if (!name) return null;
      return {
        id: asString(rec._id ?? rec.id) || name,
        label: name,
        detail: asString(rec.state ?? rec.country) || undefined,
      };
    })
    .filter((s): s is { id: string; label: string; detail?: string } => s !== null)
    .slice(0, 8);
}
