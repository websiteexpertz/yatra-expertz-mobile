import { getApiBaseUrl } from '@/config/environment';
import type {
  HomeDestination,
  HomeOffer,
  HomePackage,
  HomeStay,
} from '@/types/home';
import { fetchWithTimeout } from '@/services/fetchWithTimeout';

/**
 * Typed adapters for the verified public content endpoints.
 * Activation is controlled by the centralized environment config —
 * a bare base URL no longer enables the network (Phase 7 safety).
 */

const BASE_URL = getApiBaseUrl();

async function getJson<T>(path: string): Promise<T> {
  const res = await fetchWithTimeout(`${BASE_URL}${path}`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`API ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

// --- Backend shapes (verified against Yatraexpertz app/api routes) ---

type ApiDestination = {
  _id?: string;
  name: string;
  state?: string;
  city?: string;
  image?: string;
  slug?: string;
};

type ApiPackage = {
  _id?: string;
  title: string;
  duration?: string;
  startingPoint?: string;
  image?: string;
  price?: number;
  currency?: string;
  featured?: boolean;
};

type ApiProperty = {
  _id?: string;
  name: string;
  location?: string;
  city?: string;
  state?: string;
  image?: string;
  price?: number;
  rating?: number;
  propertyType?: string;
};

type ApiDeal = {
  _id?: string;
  title?: string;
  name?: string;
  description?: string;
  badgeText?: string;
  image?: string;
};

function resolveImage(path?: string): string | undefined {
  if (!path) return undefined;
  if (path.startsWith('http')) return path;
  return `${BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function fetchDestinations(limit = 8): Promise<HomeDestination[]> {
  const data = await getJson<ApiDestination[] | { destinations?: ApiDestination[] }>(
    `/api/destinations?limit=${limit}`
  );
  const list = Array.isArray(data) ? data : (data.destinations ?? []);
  return list
    .filter((d) => d.name)
    .map((d) => ({
      id: d._id ?? d.slug ?? d.name,
      name: d.name,
      state: d.state ?? d.city,
      image: resolveImage(d.image) ?? '',
    }));
}

export async function fetchPackages(limit = 6): Promise<HomePackage[]> {
  const data = await getJson<ApiPackage[] | { packages?: ApiPackage[] }>('/api/packages');
  const list = (Array.isArray(data) ? data : (data.packages ?? [])).slice(0, limit);
  return list.map((p) => ({
    id: p._id ?? p.title,
    title: p.title,
    destination: p.startingPoint,
    duration: p.duration,
    image: resolveImage(p.image) ?? '',
    price: typeof p.price === 'number' && p.price > 0 ? p.price : undefined,
  }));
}

export async function fetchStays(limit = 8): Promise<HomeStay[]> {
  const [hotels, homestays] = await Promise.allSettled([
    getJson<ApiProperty[] | { hotels?: ApiProperty[] }>('/api/hotels?limit=' + Math.ceil(limit / 2)),
    getJson<ApiProperty[] | { homestays?: ApiProperty[] }>('/api/homestays?limit=' + Math.floor(limit / 2)),
  ]);
  const toStay = (p: ApiProperty, kind: HomeStay['kind']): HomeStay => ({
    id: p._id ?? p.name,
    kind,
    name: p.name,
    location: [p.location, p.city, p.state].filter(Boolean).join(', ') || 'India',
    image: resolveImage(p.image) ?? '',
  });
  const out: HomeStay[] = [];
  if (hotels.status === 'fulfilled') {
    const list = Array.isArray(hotels.value) ? hotels.value : (hotels.value.hotels ?? []);
    out.push(...list.slice(0, Math.ceil(limit / 2)).map((p) => toStay(p, 'hotel')));
  }
  if (homestays.status === 'fulfilled') {
    const list = Array.isArray(homestays.value) ? homestays.value : (homestays.value.homestays ?? []);
    out.push(...list.slice(0, Math.floor(limit / 2)).map((p) => toStay(p, 'homestay')));
  }
  return out;
}

export async function fetchOffers(limit = 4): Promise<HomeOffer[]> {
  const data = await getJson<{ deals?: ApiDeal[] } | ApiDeal[]>('/api/deals');
  const list = Array.isArray(data) ? data : (data.deals ?? []);
  return list.slice(0, limit).map((d, i) => ({
    id: d._id ?? `deal-${i}`,
    title: d.title ?? d.name ?? 'Special Offer',
    description: d.description,
    image: resolveImage(d.image),
    badge: d.badgeText,
  }));
}
