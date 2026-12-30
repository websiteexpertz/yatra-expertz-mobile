/**
 * Phase 10 — events & destination experiences contracts.
 * Mirrors GET /api/events and GET /api/destination-experiences.
 * Both catalogs are INFORMATION-ONLY in Phase 10: no registration,
 * ticketing or booking endpoint exists upstream.
 */

export type TravelEvent = {
  id: string;
  name: string;
  description?: string;
  location?: string;
  state?: string;
  city?: string;
  /** All city/state pairs when the event spans multiple locations. */
  locations?: { city?: string; state?: string }[];
  startDate?: string;
  endDate?: string;
  profileImage?: string;
  gallery?: string[];
  organizer?: string;
  category?: string;
  /** 0 = free entry. */
  ticketPrice?: number;
  /** External organiser registration URL — only rendered when https. */
  registrationUrl?: string;
};

/** Derived lifecycle — computed client-side from authoritative dates. */
export type EventStatus = 'upcoming' | 'ongoing' | 'past';

export type ExperienceCategory =
  | 'things_to_do'
  | 'cafes_restaurants'
  | 'attractions'
  | 'shopping';

export type DestinationExperience = {
  id: string;
  destinationLevel: 'state' | 'city';
  countryName?: string;
  stateName?: string;
  cityName?: string;
  category: ExperienceCategory | string;
  title: string;
  slug?: string;
  coverImage?: string;
  gallery?: string[];
  shortDescription?: string;
  detailedDescription?: string;
  address?: string;
  googleMapsUrl?: string;
  /** Category-scoped verified details (duration, cost, hours…). */
  categoryDetails?: Record<string, string>;
  isFeatured?: boolean;
};

export type ExperiencesResult = {
  resolved: {
    destinationLevel: 'state' | 'city';
    label: string;
  } | null;
  entries: DestinationExperience[];
};
