/**
 * Explore screen data contracts — states, cities and destinations.
 * Mirrors the public Yatraexpertz catalog concepts (hotel_destinations,
 * state_hero_slides, destinations, destination-experiences).
 */

export type ExploreTab = 'states' | 'cities' | 'destinations';

export type ExploreKind = 'state' | 'city' | 'destination';

/** Categories evidenced by the existing catalog content. */
export type DestinationCategory =
  | 'mountains'
  | 'adventure'
  | 'spiritual'
  | 'nature'
  | 'beaches'
  | 'heritage'
  | 'wildlife'
  | 'hillStations';

export type LocationImage = number | string;

export type ExploreState = {
  id: string;
  slug: string;
  name: string;
  tagline?: string;
  description?: string;
  /** Primary card/hero image. */
  image: LocationImage;
  /** Gallery images for the hero carousel (falls back to [image]). */
  images?: LocationImage[];
  /** True for local development fixtures — never live catalog data. */
  isFixture?: boolean;
};

export type ExploreCity = {
  id: string;
  slug: string;
  name: string;
  stateId?: string;
  stateName?: string;
  tagline?: string;
  description?: string;
  image: LocationImage;
  images?: LocationImage[];
  isFixture?: boolean;
};

export type ExploreDestination = {
  id: string;
  slug: string;
  name: string;
  stateId?: string;
  stateName?: string;
  cityId?: string;
  cityName?: string;
  category?: DestinationCategory;
  tagline?: string;
  description?: string;
  image: LocationImage;
  images?: LocationImage[];
  /** Only rendered when verified content exists. */
  bestTimeToVisit?: string;
  isFixture?: boolean;
};

export type ExploreCatalog = {
  states: ExploreState[];
  cities: ExploreCity[];
  destinations: ExploreDestination[];
};

export type ExploreSearchResults = {
  states: ExploreState[];
  cities: ExploreCity[];
  destinations: ExploreDestination[];
};
