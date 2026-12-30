import { getApiBaseUrl, isApiEnabled } from '@/config/environment';
import type {
  DestinationCategory,
  ExploreCity,
  ExploreDestination,
  ExploreState,
} from '@/types/explore';
import { fetchWithTimeout } from '@/services/fetchWithTimeout';

/**
 * Typed adapters for the verified public catalog endpoints on the existing
 * Yatraexpertz Next.js backend. Base URL comes from
 * EXPO_PUBLIC_API_BASE_URL (public config, no secrets).
 *
 * Verified public routes (Phase 2C / Phase 6 audit):
 *   GET /api/hotel-destinations            → state/city catalog (?state=, ?city=, ?id=|slug=)
 *   GET /api/hotel-destinations/states     → string[] of state names
 *   GET /api/locations?search=             → unified location search
 *   GET /api/hero-banners?state=&city=     → up to 5 hero slides per location
 *   GET /api/destination-experiences       → published experiences (?location=, ?category=)
 *   GET /api/destinations                  → legacy destination names (?id=)
 *
 * These functions are dormant until a base URL is configured; the Explore
 * screen uses local fixtures otherwise (see useExploreData).
 */

const BASE_URL = getApiBaseUrl();

export const EXPLORE_API_ENABLED = isApiEnabled();

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetchWithTimeout(`${BASE_URL}${path}`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) throw new Error(`API ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

function resolveImage(path?: string | null): string | undefined {
  if (!path || typeof path !== 'string') return undefined;
  if (path.startsWith('http')) return path;
  return `${BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

// --- Backend shapes (verified against Yatraexpertz app/api routes) ---

type ApiHotelDestination = {
  _id?: string;
  slug?: string;
  stateName?: string;
  cityName?: string;
  country?: string;
  active?: boolean;
  areas?: string[];
  stateData?: { topDestinations?: { name?: string; description?: string; images?: string[] }[] };
  cityData?: Record<string, unknown>;
};

type ApiHeroSlide = {
  id?: string;
  destinationName?: string;
  headline?: string;
  tagline?: string;
  description?: string;
  imageUrl?: string;
  altText?: string;
  displayOrder?: number;
};

type ApiLocation = {
  _id?: string;
  name?: string;
  displayName?: string;
  city?: string;
  state?: string;
  type?: 'city' | 'area' | 'hotel' | 'homestay' | 'state';
};

type ApiExperience = {
  _id?: string;
  title?: string;
  category?: string;
  shortDescription?: string;
  coverImage?: string;
  status?: string;
};

const EXPERIENCE_CATEGORY_MAP: Record<string, DestinationCategory> = {
  things_to_do: 'adventure',
  cafes_restaurants: 'nature',
  attractions: 'heritage',
  shopping: 'heritage',
};

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

/** GET /api/hotel-destinations/states → unique state names. */
export async function fetchStateNames(signal?: AbortSignal): Promise<string[]> {
  const data = await getJson<string[] | { data?: string[] }>('/api/hotel-destinations/states', signal);
  const list = Array.isArray(data) ? data : (data.data ?? []);
  return [...new Set(list.filter((s): s is string => typeof s === 'string' && s.length > 0))];
}

/** GET /api/hotel-destinations?state= → city-level catalog entries for a state. */
export async function fetchDestinationsByState(
  stateName: string,
  signal?: AbortSignal
): Promise<ApiHotelDestination[]> {
  const data = await getJson<ApiHotelDestination[] | { destinations?: ApiHotelDestination[] }>(
    `/api/hotel-destinations?state=${encodeURIComponent(stateName)}`,
    signal
  );
  const list = Array.isArray(data) ? data : (data.destinations ?? []);
  return list.filter((d) => d.active !== false);
}

/** GET /api/hotel-destinations?id=|slug= → single state/city record. */
export async function fetchHotelDestination(
  key: string,
  signal?: AbortSignal
): Promise<ApiHotelDestination | null> {
  try {
    return await getJson<ApiHotelDestination>(
      `/api/hotel-destinations?id=${encodeURIComponent(key)}`,
      signal
    );
  } catch {
    return null;
  }
}

/** GET /api/hero-banners?state=&city= → scenic slides for a location. */
export async function fetchHeroSlides(
  params: { state?: string; city?: string },
  signal?: AbortSignal
): Promise<ApiHeroSlide[]> {
  const qs = new URLSearchParams();
  if (params.city) qs.set('city', params.city);
  if (params.state) qs.set('state', params.state);
  const data = await getJson<{ slides?: ApiHeroSlide[] }>(`/api/hero-banners?${qs}`, signal);
  return (data.slides ?? [])
    .filter((s) => s.imageUrl)
    .sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99));
}

/** GET /api/destination-experiences?location= → published experiences. */
export async function fetchExperiences(
  location: string,
  signal?: AbortSignal
): Promise<ApiExperience[]> {
  const data = await getJson<{ entries?: ApiExperience[] }>(
    `/api/destination-experiences?location=${encodeURIComponent(location)}`,
    signal
  );
  return (data.entries ?? []).filter((e) => e.status !== 'draft');
}

/** GET /api/locations?search= → unified location search (states/cities/areas). */
export async function searchLocations(query: string, signal?: AbortSignal): Promise<ApiLocation[]> {
  const data = await getJson<ApiLocation[] | { locations?: ApiLocation[] }>(
    `/api/locations?search=${encodeURIComponent(query)}`,
    signal
  );
  return Array.isArray(data) ? data : (data.locations ?? []);
}

// --- Normalizers: backend shapes → Explore types ---

export function normalizeStateNames(names: string[]): ExploreState[] {
  return names.map((name) => ({
    id: `api-state-${slugify(name)}`,
    slug: slugify(name),
    name,
    image: '',
  }));
}

export function normalizeCity(dest: ApiHotelDestination): ExploreCity | null {
  const name = asString(dest.cityName);
  const stateName = asString(dest.stateName);
  if (!name || !stateName) return null;
  const gallery = [
    ...collectImages(dest.stateData?.topDestinations ?? []),
    ...collectImages(dest.cityData ? Object.values(dest.cityData) : []),
  ];
  return {
    id: dest._id ?? dest.slug ?? slugify(`${stateName}-${name}`),
    slug: dest.slug ?? slugify(`${stateName}-${name}`),
    name,
    stateName,
    image: gallery[0] ?? '',
    images: gallery.length ? gallery : undefined,
  };
}

export function normalizeDestination(
  dest: ApiHotelDestination,
  item: { name?: string; description?: string; images?: string[] }
): ExploreDestination | null {
  const name = asString(item.name);
  const stateName = asString(dest.stateName);
  const cityName = asString(dest.cityName);
  if (!name) return null;
  const images = (item.images ?? []).map(resolveImage).filter((i): i is string => !!i);
  return {
    id: `${dest._id ?? slugify(stateName ?? '')}-${slugify(name)}`,
    slug: slugify(name),
    name,
    stateName,
    cityName,
    image: images[0] ?? '',
    images: images.length ? images : undefined,
    description: asString(item.description),
  };
}

export function normalizeHeroImages(slides: ApiHeroSlide[]): string[] {
  return slides
    .map((s) => resolveImage(s.imageUrl))
    .filter((i): i is string => !!i);
}

export function normalizeExperiences(entries: ApiExperience[]): {
  title: string;
  category?: DestinationCategory;
  description?: string;
  image?: string;
}[] {
  return entries
    .filter((e) => asString(e.title))
    .map((e) => ({
      title: e.title as string,
      category: e.category ? EXPERIENCE_CATEGORY_MAP[e.category] : undefined,
      description: asString(e.shortDescription),
      image: resolveImage(e.coverImage),
    }));
}

function collectImages(nodes: unknown[]): string[] {
  const out: string[] = [];
  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue;
    const rec = node as Record<string, unknown>;
    const single = asString(rec.profileImage) ?? asString(rec.image);
    if (single) out.push(resolveImage(single) as string);
    if (Array.isArray(rec.images)) {
      for (const img of rec.images) {
        const resolved = resolveImage(asString(img));
        if (resolved) out.push(resolved);
      }
    }
  }
  return [...new Set(out)];
}
