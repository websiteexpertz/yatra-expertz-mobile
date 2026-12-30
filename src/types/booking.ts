/**
 * Booking draft + server quote contracts for the Phase 8 pre-payment
 * review flow. The backend remains the source of truth for pricing —
 * client-side numbers are estimates until a BookingQuote is returned.
 */

import type { BookingPropertyType, PropertyRoom, PropertySummary, StaySearchParams } from './accommodation';

export type GuestDetails = {
  name: string;
  email: string;
  phone: string;
  specialRequests: string;
};

export type RoomSelection = {
  roomId: string;
  roomCount: number;
};

export type TaxComponent = {
  label: string;
  rate?: number;
  amount: number;
};

export type TaxBreakdown = {
  components?: TaxComponent[];
  totalTax?: number;
  [key: string]: unknown;
};

export type RoomChargeLine = {
  roomId: string;
  name: string;
  nightlyRate: number;
  roomCount: number;
  nights: number;
  originalAmount: number;
  discountAmount: number;
  amount: number;
  taxBreakdown?: TaxBreakdown;
  dealTitle?: string;
};

export type BookingQuoteRoom = {
  id: string;
  name: string;
  bedType?: string;
  size?: number;
  maxGuests?: number;
  roomView?: string;
  mealPlan?: string;
  amenities: string[];
  images: string[];
  nightlyRate: number;
  roomCount: number;
  isEntireProperty?: boolean;
};

/** Public quote shape returned by GET/POST/PATCH /api/booking-review. */
export type BookingQuote = {
  property: {
    id: string;
    type: BookingPropertyType;
    name: string;
    category?: string;
    starCategory?: number;
    rating?: number;
    reviewCount?: number;
    location?: string;
    address?: string;
    images: string[];
    checkInTime?: string;
    checkOutTime?: string;
    policies: Record<string, string | string[] | null>;
    policyVersion: string;
    requiredPoliciesMissing: string[];
  };
  room: BookingQuoteRoom;
  rooms: BookingQuoteRoom[];
  selection: {
    propertyType: BookingPropertyType;
    propertyId: string;
    roomId: string;
    checkIn: string;
    checkOut: string;
    rooms: number;
    guests: number;
    nights: number;
    roomItems?: RoomSelection[];
  };
  pricing: {
    currency: 'INR';
    nightlyRate: number;
    roomCount: number;
    nights: number;
    originalAccommodation: number;
    accommodation: number;
    taxes: number;
    taxBreakdown?: TaxBreakdown;
    roomCharges?: RoomChargeLine[];
    otherCharges: number;
    discount: number;
    additionalCharges: number;
    total: number;
    fullPaymentAmount: number;
    advancePaymentAmount: number | null;
    balanceAtProperty: number | null;
  };
  appliedDeal?: { title?: string; discountAmount?: number } | null;
  appliedDeals?: ({ title?: string; discountAmount?: number } | null)[];
  paymentOption: 'full' | 'commission';
  checkoutStarted: boolean;
  guestDetails: GuestDetails;
  policyVersion: string;
  priceChanged: boolean;
  returnPath?: string;
  expiresAt: string;
  requiresAuth?: boolean;
  cancellationPolicy?: {
    title: string;
    thresholdHours: number;
    rules: { thresholdHours: number; chargePercentage: number; label: string }[];
    conditions: string[];
    summary: string;
  };
};

/**
 * In-memory booking draft. NEVER persisted — cleared on logout and app
 * restart. Holds only non-sensitive search/selection state plus the
 * server-issued review token (which authorises quote access, not payment).
 */
export type BookingDraft = {
  property: Pick<
    PropertySummary,
    'id' | 'kind' | 'bookingType' | 'name' | 'location' | 'city' | 'state' | 'image' | 'images' | 'price' | 'maxGuests'
  > & { rooms?: PropertyRoom[] };
  search: StaySearchParams;
  /** Selected room categories with quantities. */
  roomSelections: RoomSelection[];
  /** Guest details captured on the guests step (non-sensitive contact info). */
  guestDetails: GuestDetails | null;
  /** Server-issued review token + quote snapshot (set after quote creation). */
  reviewToken: string | null;
  quote: BookingQuote | null;
  /** Monotonic version — bump on any selection change to invalidate quotes. */
  revision: number;
};
