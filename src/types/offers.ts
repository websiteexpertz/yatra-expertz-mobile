/**
 * Phase 10 — offers & deals contracts.
 * Mirrors the public projection of GET /api/deals — active, approved,
 * in-window property deals with server-computed pricing.
 * There is NO coupon/promo-code validation endpoint upstream: offers are
 * informational with verified property routing only.
 */

export type OfferPropertyType = 'hotel' | 'homestay';

export type TravelOffer = {
  id: string;
  /** Internal deal id (same as id). */
  dealId: string;
  propertyId: string;
  propertyType: OfferPropertyType;
  propertyName: string;
  location?: string;
  city?: string;
  state?: string;
  image?: string;
  title: string;
  offerHeadline?: string;
  description?: string;
  additionalTerms?: string;
  discountType?: 'percentage' | 'fixed' | 'free_night' | string;
  discountValue?: number;
  badgeText?: string;
  /** Server-computed nightly stay pricing for the cheapest eligible room. */
  originalPrice?: number;
  discountedPrice?: number;
  savingsAmount?: number;
  nightlyRoomRate?: number;
  bookingStartDate?: string;
  bookingEndDate?: string;
  stayStartDate?: string;
  stayEndDate?: string;
  minimumNights?: number | null;
  applicableDays?: string;
  applicableRoomNames?: string[];
};
