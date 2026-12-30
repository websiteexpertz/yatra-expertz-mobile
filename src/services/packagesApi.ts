import { isPackagesApiEnabled } from '@/config/environment';
import {
  asNumber,
  asString,
  asStringArray,
  resolveMediaUrl,
  travelRequest,
  TravelApiError,
} from '@/services/travelHttp';
import type {
  PackageCustomField,
  PackageEnquiryDraft,
  PackageEnquiryResult,
  TravelPackage,
} from '@/types/packages';
import type { EnquiryContact } from '@/types/transport';

/**
 * Phase 10 package adapters — verified contract only.
 *
 *   GET  /api/packages          → full active catalog (array, no paging)
 *   GET  /api/packages/[id]     → single package detail
 *   GET  /api/packages?id=      → single package detail (alternate form)
 *   POST /api/package-inquiries → pending enquiry record (NOT a booking)
 *
 * Deliberately NOT called:
 *   - POST /api/package-bookings — creates a real booking record; payment
 *     and booking execution stay deferred to Phase 14.
 *   - Any package-inquiries read route — unauthenticated PII upstream and
 *     not exposed by the gateway.
 *
 * Activation: EXPO_PUBLIC_PACKAGES_DATA_SOURCE=api + approved origin.
 */

export const PACKAGES_API_ENABLED = isPackagesApiEnabled();
export { TravelApiError };

// --- Normalization -----------------------------------------------------------

function normalizeStringList(value: unknown): string[] {
  return asStringArray(value);
}

function normalizeCustomFields(value: unknown): PackageCustomField[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((f): PackageCustomField | null => {
      if (!f || typeof f !== 'object') return null;
      const rec = f as Record<string, unknown>;
      const fieldName = asString(rec.fieldName);
      if (!fieldName) return null;
      const raw = rec.value;
      return {
        id: asString(rec.id) || undefined,
        section: asString(rec.section) || undefined,
        fieldName,
        fieldType: asString(rec.fieldType) || undefined,
        value: Array.isArray(raw) ? asStringArray(raw) : typeof raw === 'string' ? raw : undefined,
      };
    })
    .filter((f): f is PackageCustomField => f !== null);
}

function normalizeItinerary(value: unknown): TravelPackage['itinerary'] {
  if (!Array.isArray(value)) return undefined;
  const days = value
    .map((d): NonNullable<TravelPackage['itinerary']>[number] | null => {
      if (!d || typeof d !== 'object') return null;
      const rec = d as Record<string, unknown>;
      const title = asString(rec.title);
      const description = asString(rec.description);
      if (!title && !description) return null;
      return {
        day: asNumber(rec.day),
        title: title || undefined,
        destination: asString(rec.destination) || undefined,
        description: description || undefined,
      };
    })
    .filter((d): d is NonNullable<typeof d> => d !== null);
  return days.length ? days : undefined;
}

function normalizeThingsToCarry(value: unknown): TravelPackage['thingsToCarry'] {
  if (!Array.isArray(value)) return undefined;
  const out: { category?: string; items?: string[] }[] = [];
  for (const item of value) {
    if (typeof item === 'string' && item.trim()) {
      out.push({ items: [item.trim()] });
      continue;
    }
    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const items = asStringArray(rec.items);
      if (items.length) out.push({ category: asString(rec.category) || undefined, items });
    }
  }
  return out.length ? out : undefined;
}

function normalizeRefundTiers(value: unknown): TravelPackage['refundTiers'] {
  if (!Array.isArray(value)) return undefined;
  const tiers = value
    .map((t): NonNullable<TravelPackage['refundTiers']>[number] | null => {
      if (!t || typeof t !== 'object') return null;
      const rec = t as Record<string, unknown>;
      const timeframe = asString(rec.timeframe);
      const refundInfo = asString(rec.refundInfo);
      if (!timeframe && !refundInfo) return null;
      return { timeframe: timeframe || undefined, refundInfo: refundInfo || undefined };
    })
    .filter((t): t is NonNullable<typeof t> => t !== null);
  return tiers.length ? tiers : undefined;
}

/** Normalize one raw package document into the app contract. */
export function normalizePackage(raw: unknown): TravelPackage | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const id = asString(p._id ?? p.id);
  const title = asString(p.title ?? p.name);
  if (!id || !title) return null;
  const gallery = asStringArray(p.gallery).map(resolveMediaUrl).filter((u): u is string => !!u);
  const image = resolveMediaUrl(asString(p.image)) ?? gallery[0];
  const price = asNumber(p.price);
  return {
    id,
    title,
    description: asString(p.description) || undefined,
    fullDescription: asString(p.fullDescription) || undefined,
    duration: asString(p.duration) || undefined,
    startingPoint: asString(p.startingPoint) || undefined,
    category: asString(p.category) || undefined,
    badge: asString(p.badge) || undefined,
    image,
    gallery: gallery.length ? gallery : image ? [image] : undefined,
    // A non-positive or missing price is NOT a price — render "on request".
    price: price && price > 0 ? price : undefined,
    currency: asString(p.currency) || 'INR',
    featured: p.featured === true,
    inclusions: normalizeStringList(p.inclusions),
    exclusions: normalizeStringList(p.exclusions),
    itinerary: normalizeItinerary(p.itinerary),
    importantNotes: normalizeStringList(p.importantNotes),
    termsConditions: normalizeStringList(p.termsConditions),
    thingsToCarry: normalizeThingsToCarry(p.thingsToCarry),
    refundTiers: normalizeRefundTiers(p.refundTiers),
    refundPolicyNotes: asString(p.refundPolicyNotes) || undefined,
    customFields: normalizeCustomFields(p.customFields),
  };
}

// --- Reads -------------------------------------------------------------------

/** GET /api/packages — the complete active catalog (bounded, no paging). */
export async function fetchPackages(signal?: AbortSignal): Promise<TravelPackage[]> {
  const data = await travelRequest<unknown>(PACKAGES_API_ENABLED, 'GET', '/api/packages', undefined, undefined, signal);
  const list = Array.isArray(data) ? data : ((data as Record<string, unknown>)?.packages ?? []);
  if (!Array.isArray(list)) return [];
  return list.map(normalizePackage).filter((p): p is TravelPackage => p !== null);
}

/** GET /api/packages/[id] — single package detail. */
export async function fetchPackage(id: string, signal?: AbortSignal): Promise<TravelPackage | null> {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  const data = await travelRequest<unknown>(
    PACKAGES_API_ENABLED,
    'GET',
    `/api/packages/${encodeURIComponent(id)}`,
    undefined,
    undefined,
    signal
  );
  return normalizePackage(data);
}

// --- Enquiry -----------------------------------------------------------------

/**
 * POST /api/package-inquiries — creates a PENDING enquiry record only.
 * Never a booking, never a payment. The backend deduplicates on
 * clientRequestId (Phase 10 hardening), so retries are safe.
 */
export async function submitPackageEnquiry(
  pkg: TravelPackage,
  draft: PackageEnquiryDraft,
  contact: EnquiryContact,
  clientRequestId: string,
  signal?: AbortSignal
): Promise<PackageEnquiryResult> {
  const data = await travelRequest<Record<string, unknown>>(
    PACKAGES_API_ENABLED,
    'POST',
    '/api/package-inquiries',
    {
      packageId: pkg.id,
      packageTitle: pkg.title,
      fullName: contact.fullName,
      phone: contact.mobile,
      email: contact.email,
      startDate: draft.startDate || '',
      adults: draft.adults,
      children: draft.children,
      accommodationType: draft.accommodationType,
      budget: draft.budget,
      modeOfTravel: draft.modeOfTravel,
      carType: draft.carType,
      additionalDetails: draft.additionalDetails,
      clientRequestId,
      consent: true,
    },
    undefined,
    signal
  );
  return {
    inquiryId: asString(data.inquiryId) || asString(data._id),
    deduplicated: data.deduplicated === true,
  };
}
