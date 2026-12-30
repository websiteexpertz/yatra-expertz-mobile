/**
 * Accommodation contracts — mirror the verified Yatraexpertz backend shapes
 * (GET /api/hotels, /api/homestays, /{kind}/{id}/availability).
 * 'luxury' is a curated view over the same catalog (isLuxury flag), not a
 * separate inventory model.
 */

export type AccommodationKind = 'hotel' | 'homestay' | 'luxury';

/** Backend booking-review only supports these two stay types. */
export type BookingPropertyType = 'hotel' | 'homestay';

export type PropertyRoom = {
  id: string;
  name: string;
  /** Raw room type label from the backend (e.g. "Deluxe Room"). */
  type?: string;
  /** Nightly rate in INR. */
  price: number;
  /** Units of this room category available (backend `availability`). */
  availability?: number;
  maxGuests?: number;
  bedType?: string;
  size?: number;
  roomView?: string;
  mealPlan?: string;
  amenities: string[];
  images: string[];
  /** YYYY-MM-DD dates blocked for this room (owner-managed). */
  blockedDates?: string[];
  taxesAndFees?: number;
};

export type PropertySummary = {
  id: string;
  kind: AccommodationKind;
  /** Which booking-review propertyType this property maps to. */
  bookingType: BookingPropertyType;
  name: string;
  location: string;
  city?: string;
  state?: string;
  address?: string;
  /** Remote URL or bundled asset (fixtures). */
  image?: string | number;
  images: (string | number)[];
  /** Lowest nightly rate across rooms (or property-level price). */
  price: number;
  rating?: number;
  reviews?: number;
  amenities: string[];
  description?: string;
  propertyType?: string;
  starCategory?: number;
  popular?: boolean;
  isLuxury?: boolean;
  maxGuests?: number;
  rooms: PropertyRoom[];
  checkInTime?: string;
  checkOutTime?: string;
  hostName?: string;
  source?: string;
  /** True for local development fixtures — never real inventory. */
  isFixture?: boolean;
};

export type StaySearchParams = {
  /** Free-text destination/location (city or state name). */
  destination?: string;
  /** YYYY-MM-DD check-in (backend convention: inclusive). */
  checkIn?: string;
  /** YYYY-MM-DD check-out (backend convention: exclusive). */
  checkOut?: string;
  adults: number;
  children: number;
  rooms: number;
};

export type AvailabilityRoomInfo = {
  id: string;
  type?: string;
  price: number;
  availability: number;
};

export type AvailabilityInfo = {
  propertyId: string;
  /** 'ok' = live response; 'unknown' = not yet fetched; 'error' = failed. */
  status: 'ok' | 'unknown' | 'error';
  nightlyPrice: number;
  totalInventory: number;
  /** Sorted YYYY-MM-DD dates that are booked or blocked (nights). */
  bookedDates: string[];
  /** Per-date booked unit counts (for partial-capacity display). */
  occupancyByDate: Record<string, number>;
  rooms: AvailabilityRoomInfo[];
};

export type SortOption = 'recommended' | 'price_asc' | 'price_desc' | 'rating';

export type PropertyFilters = {
  /** Inclusive nightly-price bounds in INR; undefined = unbounded. */
  minPrice?: number;
  maxPrice?: number;
  amenities: string[];
  /** Minimum genuine rating. */
  minRating?: number;
};

export type LocationSuggestion = {
  id: string;
  name: string;
  kind: 'state' | 'city' | 'area' | 'other';
};
