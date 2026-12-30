import { isOffersApiEnabled } from '@/config/environment';
import {
  asNumber,
  asString,
  asStringArray,
  resolveMediaUrl,
  travelRequest,
  TravelApiError,
} from '@/services/travelHttp';
import type { OfferPropertyType, TravelOffer } from '@/types/offers';

/**
 * Phase 10 offers adapter — verified contract only.
 *
 *   GET /api/deals?category=&location=&propertyId= → active approved deals
 *
 * The backend already filters to published+approved+in-window deals with
 * live properties and computes pricing server-side. Deals are
 * PROPERTY-scoped (hotel|homestay) — there is no package/event discount
 * and NO coupon-validation endpoint upstream, so offers stay
 * informational with verified property routing.
 *
 * Activation: EXPO_PUBLIC_OFFERS_DATA_SOURCE=api + approved origin.
 */

export const OFFERS_API_ENABLED = isOffersApiEnabled();
export { TravelApiError };

export type OfferCategoryFilter = 'all' | OfferPropertyType;

export function normalizeOffer(raw: unknown): TravelOffer | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const id = asString(d._id ?? d.dealId ?? d.id);
  const propertyId = asString(d.propertyId);
  const propertyType = d.propertyType === 'homestay' ? 'homestay' : d.propertyType === 'hotel' ? 'hotel' : null;
  const title = asString(d.title ?? d.offerHeadline ?? d.name);
  if (!id || !propertyId || !propertyType || !title) return null;
  return {
    id,
    dealId: asString(d.dealId) || id,
    propertyId,
    propertyType,
    propertyName: asString(d.propertyName) || 'Property',
    location: asString(d.location) || undefined,
    city: asString(d.city) || undefined,
    state: asString(d.state) || undefined,
    image: resolveMediaUrl(asString(d.image)) ?? undefined,
    title,
    offerHeadline: asString(d.offerHeadline) || undefined,
    description: asString(d.description) || undefined,
    additionalTerms: asString(d.additionalTerms) || undefined,
    discountType: asString(d.discountType) || undefined,
    discountValue: asNumber(d.discountValue),
    badgeText: asString(d.badgeText) || undefined,
    originalPrice: asNumber(d.originalPrice),
    discountedPrice: asNumber(d.discountedPrice),
    savingsAmount: asNumber(d.savingsAmount),
    nightlyRoomRate: asNumber(d.nightlyRoomRate),
    bookingStartDate: asString(d.bookingStartDate) || undefined,
    bookingEndDate: asString(d.bookingEndDate) || undefined,
    stayStartDate: asString(d.stayStartDate) || undefined,
    stayEndDate: asString(d.stayEndDate) || undefined,
    minimumNights: asNumber(d.minimumNights) ?? null,
    applicableDays: asString(d.applicableDays) || undefined,
    applicableRoomNames: asStringArray(d.applicableRoomNames),
  };
}

/** GET /api/deals — active offers only (server-enforced). */
export async function fetchOffers(
  category: OfferCategoryFilter = 'all',
  location?: string,
  signal?: AbortSignal
): Promise<TravelOffer[]> {
  const params = new URLSearchParams();
  if (category !== 'all') params.set('category', category);
  const loc = location?.trim();
  if (loc) params.set('location', loc);
  const qs = params.toString();
  const data = await travelRequest<Record<string, unknown>>(
    OFFERS_API_ENABLED,
    'GET',
    `/api/deals${qs ? `?${qs}` : ''}`,
    undefined,
    undefined,
    signal
  );
  const list = Array.isArray(data.deals) ? data.deals : [];
  return list.map(normalizeOffer).filter((o): o is TravelOffer => o !== null);
}

/** Internal route for an offer's eligible property — validated, never arbitrary. */
export function offerPropertyRoute(offer: TravelOffer): string {
  const base = offer.propertyType === 'homestay' ? '/homestays' : '/hotels';
  return `${base}/${encodeURIComponent(offer.propertyId)}`;
}
