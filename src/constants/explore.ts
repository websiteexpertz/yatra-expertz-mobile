import type {
  DestinationCategory,
  ExploreCatalog,
  ExploreCity,
  ExploreDestination,
  ExploreSearchResults,
  ExploreState,
} from '@/types/explore';

/**
 * DEVELOPMENT-ONLY Explore fixtures.
 *
 * Source of truth: the existing Yatraexpertz website catalog —
 *   - Destination names/descriptions mirror FALLBACK_DESTINATIONS in
 *     Yatraexpertz/app/destinations/page.tsx (the site's own catalog fallback).
 *   - City names mirror the seeded public locations (Dehradun, Mussoorie,
 *     Rishikesh, Haridwar, Nainital, Udaipur, Jaipur, Delhi, Manali, Shimla).
 *   - States mirror the site's KNOWN_STATES vocabulary, limited to states
 *     that have fixture content.
 *
 * Images are representative travel photography already bundled for Home;
 * they are NOT verified per-location photography. Every record is flagged
 * `isFixture: true` and must never be presented as live inventory.
 * Live catalog data only flows when EXPO_PUBLIC_API_BASE_URL is configured
 * and the verified public endpoints respond.
 */

const IMG = {
  scenic: require('@/assets/images/scenic-header.webp'),
  khirsu: require('@/assets/images/dest-khirsu.jpg'),
  binsar: require('@/assets/images/dest-binsar.jpg'),
  karnaprayag: require('@/assets/images/dest-karnaprayag.jpg'),
  nainital: require('@/assets/images/dest-nainital.webp'),
  spiti: require('@/assets/images/dest-spiti.jpg'),
  ob1: require('@/assets/images/onboarding-1.jpg'),
  ob2: require('@/assets/images/onboarding-2.jpg'),
  ob3: require('@/assets/images/onboarding-3.jpg'),
  promo1: require('@/assets/images/promo-1.jpg'),
  promo2: require('@/assets/images/promo-2.jpg'),
  promo3: require('@/assets/images/promo-3.jpg'),
  promo4: require('@/assets/images/promo-4.jpg'),
  stay1: require('@/assets/images/stay-1.jpg'),
  stay2: require('@/assets/images/stay-2.jpg'),
  stay3: require('@/assets/images/stay-3.jpg'),
  stay4: require('@/assets/images/stay-4.jpg'),
};

export const EXPLORE_CATEGORIES: { id: DestinationCategory; label: string }[] = [
  { id: 'mountains', label: 'Mountains' },
  { id: 'adventure', label: 'Adventure' },
  { id: 'spiritual', label: 'Spiritual' },
  { id: 'nature', label: 'Nature' },
  { id: 'beaches', label: 'Beaches' },
  { id: 'heritage', label: 'Heritage' },
  { id: 'wildlife', label: 'Wildlife' },
  { id: 'hillStations', label: 'Hill Stations' },
];

export function categoryLabel(category?: DestinationCategory): string | undefined {
  return EXPLORE_CATEGORIES.find((c) => c.id === category)?.label;
}

const STATES: ExploreState[] = [
  {
    id: 'state-uttarakhand', slug: 'uttarakhand', name: 'Uttarakhand',
    image: IMG.scenic, images: [IMG.scenic, IMG.khirsu, IMG.binsar, IMG.nainital, IMG.ob1],
    isFixture: true,
  },
  {
    id: 'state-himachal-pradesh', slug: 'himachal-pradesh', name: 'Himachal Pradesh',
    image: IMG.scenic, images: [IMG.scenic, IMG.spiti, IMG.stay3, IMG.stay4, IMG.promo1],
    isFixture: true,
  },
  {
    id: 'state-karnataka', slug: 'karnataka', name: 'Karnataka',
    image: IMG.scenic, images: [IMG.scenic, IMG.ob3, IMG.promo2],
    isFixture: true,
  },
  {
    id: 'state-arunachal-pradesh', slug: 'arunachal-pradesh', name: 'Arunachal Pradesh',
    image: IMG.scenic, images: [IMG.scenic, IMG.promo1, IMG.ob1],
    isFixture: true,
  },
  {
    id: 'state-tamil-nadu', slug: 'tamil-nadu', name: 'Tamil Nadu',
    image: IMG.scenic, images: [IMG.scenic, IMG.promo4, IMG.ob3],
    isFixture: true,
  },
  {
    id: 'state-madhya-pradesh', slug: 'madhya-pradesh', name: 'Madhya Pradesh',
    image: IMG.scenic, images: [IMG.scenic, IMG.stay1, IMG.promo2],
    isFixture: true,
  },
  {
    id: 'state-rajasthan', slug: 'rajasthan', name: 'Rajasthan',
    image: IMG.scenic, images: [IMG.scenic, IMG.stay2, IMG.promo3],
    isFixture: true,
  },
  {
    id: 'state-goa', slug: 'goa', name: 'Goa',
    image: IMG.scenic, images: [IMG.scenic, IMG.promo4, IMG.ob3],
    isFixture: true,
  },
  {
    id: 'state-delhi', slug: 'delhi', name: 'Delhi',
    image: IMG.scenic, images: [IMG.scenic, IMG.stay2, IMG.promo1],
    isFixture: true,
  },
];

const CITIES: ExploreCity[] = [
  { id: 'city-dehradun', slug: 'dehradun', name: 'Dehradun', stateId: 'state-uttarakhand', stateName: 'Uttarakhand', image: IMG.ob2, images: [IMG.ob2, IMG.scenic], isFixture: true },
  { id: 'city-mussoorie', slug: 'mussoorie', name: 'Mussoorie', stateId: 'state-uttarakhand', stateName: 'Uttarakhand', image: IMG.scenic, images: [IMG.scenic, IMG.ob2], isFixture: true },
  { id: 'city-rishikesh', slug: 'rishikesh', name: 'Rishikesh', stateId: 'state-uttarakhand', stateName: 'Uttarakhand', image: IMG.promo1, images: [IMG.promo1, IMG.scenic], isFixture: true },
  { id: 'city-haridwar', slug: 'haridwar', name: 'Haridwar', stateId: 'state-uttarakhand', stateName: 'Uttarakhand', image: IMG.promo3, images: [IMG.promo3, IMG.scenic], isFixture: true },
  { id: 'city-nainital', slug: 'nainital', name: 'Nainital', stateId: 'state-uttarakhand', stateName: 'Uttarakhand', image: IMG.nainital, images: [IMG.nainital, IMG.scenic], isFixture: true },
  { id: 'city-manali', slug: 'manali', name: 'Manali', stateId: 'state-himachal-pradesh', stateName: 'Himachal Pradesh', image: IMG.promo2, images: [IMG.promo2, IMG.scenic], isFixture: true },
  { id: 'city-shimla', slug: 'shimla', name: 'Shimla', stateId: 'state-himachal-pradesh', stateName: 'Himachal Pradesh', image: IMG.ob2, images: [IMG.ob2, IMG.scenic], isFixture: true },
  { id: 'city-jaipur', slug: 'jaipur', name: 'Jaipur', stateId: 'state-rajasthan', stateName: 'Rajasthan', image: IMG.stay1, images: [IMG.stay1, IMG.scenic], isFixture: true },
  { id: 'city-udaipur', slug: 'udaipur', name: 'Udaipur', stateId: 'state-rajasthan', stateName: 'Rajasthan', image: IMG.stay2, images: [IMG.stay2, IMG.scenic], isFixture: true },
  { id: 'city-delhi', slug: 'delhi-ncr', name: 'Delhi', stateId: 'state-delhi', stateName: 'Delhi', image: IMG.scenic, images: [IMG.scenic, IMG.stay2], isFixture: true },
];

const DESTINATIONS: ExploreDestination[] = [
  {
    id: 'dest-khirsu', slug: 'khirsu', name: 'Khirsu', stateId: 'state-uttarakhand', stateName: 'Uttarakhand',
    category: 'mountains', image: IMG.khirsu, images: [IMG.khirsu, IMG.scenic, IMG.promo1],
    description: 'A serene and unexplored hamlet nestled in the Garhwal Himalayas, surrounded by dense pine forests and offering 300km panoramic views of snow-capped peaks.',
    isFixture: true,
  },
  {
    id: 'dest-binsar', slug: 'binsar', name: 'Binsar', stateId: 'state-uttarakhand', stateName: 'Uttarakhand',
    category: 'mountains', image: IMG.binsar, images: [IMG.binsar, IMG.scenic, IMG.promo2],
    description: 'Perched on Jhandi Dhar hills, Binsar is a tranquil wildlife sanctuary famed for oak and rhododendron forests, birdwatching, and majestic Himalayan sunsets.',
    isFixture: true,
  },
  {
    id: 'dest-munsiyari', slug: 'munsiyari', name: 'Munsiyari', stateId: 'state-uttarakhand', stateName: 'Uttarakhand',
    category: 'mountains', image: IMG.ob1, images: [IMG.ob1, IMG.scenic, IMG.promo3],
    description: 'Known as Little Kashmir, Munsiyari sits at the base of the magnificent Panchachuli peaks and serves as a gateway to high-altitude Himalayan glacier treks.',
    isFixture: true,
  },
  {
    id: 'dest-kanatal', slug: 'kanatal', name: 'Kanatal', stateId: 'state-uttarakhand', stateName: 'Uttarakhand',
    category: 'mountains', image: IMG.ob2, images: [IMG.ob2, IMG.scenic, IMG.promo4],
    description: 'A peaceful hill retreat near Mussoorie surrounded by mist-laden peaks, apple orchards, and pine trails ideal for adventure camping and nature walks.',
    isFixture: true,
  },
  {
    id: 'dest-tawang', slug: 'tawang', name: 'Tawang', stateId: 'state-arunachal-pradesh', stateName: 'Arunachal Pradesh',
    category: 'spiritual', image: IMG.promo1, images: [IMG.promo1, IMG.scenic, IMG.ob1],
    description: 'Home to India\'s largest monastery, high-altitude frozen lakes, and breathtaking mountain passes rich in Monpa tribal culture and spiritual heritage.',
    isFixture: true,
  },
  {
    id: 'dest-gokarna', slug: 'gokarna', name: 'Gokarna', stateId: 'state-karnataka', stateName: 'Karnataka',
    category: 'beaches', image: IMG.ob3, images: [IMG.ob3, IMG.scenic, IMG.promo2],
    description: 'A peaceful temple town bordered by pristine crescent beaches like Kudle and Om Beach, offering tranquil coastal cliffs and laid-back sunsets.',
    isFixture: true,
  },
  {
    id: 'dest-chopta', slug: 'chopta', name: 'Chopta', stateId: 'state-uttarakhand', stateName: 'Uttarakhand',
    category: 'adventure', image: IMG.promo3, images: [IMG.promo3, IMG.scenic, IMG.ob2],
    description: 'Fondly called the Mini Switzerland of Uttarakhand, Chopta features rolling alpine meadows (bugyals) and is the base for the Tungnath and Chandrashila trek.',
    isFixture: true,
  },
  {
    id: 'dest-spiti', slug: 'spiti-valley', name: 'Spiti Valley', stateId: 'state-himachal-pradesh', stateName: 'Himachal Pradesh',
    category: 'mountains', image: IMG.spiti, images: [IMG.spiti, IMG.scenic, IMG.promo1],
    description: 'A high-altitude cold desert valley characterized by ancient Tibetan monasteries, fossil villages, winding rivers, and dramatic moon-like barren mountains.',
    isFixture: true,
  },
  {
    id: 'dest-dhanushkodi', slug: 'dhanushkodi', name: 'Dhanushkodi', stateId: 'state-tamil-nadu', stateName: 'Tamil Nadu',
    category: 'beaches', image: IMG.promo4, images: [IMG.promo4, IMG.scenic, IMG.ob3],
    description: 'The ghost town at the southern tip of India where the Bay of Bengal meets the Indian Ocean, steeped in mythology, azure waters, and timeless solitude.',
    isFixture: true,
  },
  {
    id: 'dest-orchha', slug: 'orchha', name: 'Orchha', stateId: 'state-madhya-pradesh', stateName: 'Madhya Pradesh',
    category: 'heritage', image: IMG.stay1, images: [IMG.stay1, IMG.scenic, IMG.promo2],
    description: 'A medieval town along the Betwa River filled with grand Mughal-Rajput palaces, cenotaphs, ancient murals, and sacred temples untouched by modern rush.',
    isFixture: true,
  },
  {
    id: 'dest-shangarh', slug: 'shangarh', name: 'Shangarh', stateId: 'state-himachal-pradesh', stateName: 'Himachal Pradesh',
    category: 'nature', image: IMG.stay3, images: [IMG.stay3, IMG.scenic, IMG.promo3],
    description: 'A hidden gem in the Sainj Valley surrounded by the Great Himalayan National Park, famous for its sacred meadows and traditional wooden pagoda temples.',
    isFixture: true,
  },
  {
    id: 'dest-chindi', slug: 'chindi', name: 'Chindi', stateId: 'state-himachal-pradesh', stateName: 'Himachal Pradesh',
    category: 'nature', image: IMG.stay4, images: [IMG.stay4, IMG.scenic, IMG.ob2],
    description: 'An idyllic valley hamlet in the Mandi district adorned with lush apple orchards, deodar forests, ancient stone temples, and untouched tranquility.',
    isFixture: true,
  },
  {
    // Mirrors the Home "Popular Destinations" fixture so both surfaces
    // resolve to the same detail page (same id/slug).
    id: 'dest-karnaprayag', slug: 'karnaprayag', name: 'Karnaprayag', stateId: 'state-uttarakhand', stateName: 'Uttarakhand',
    category: 'mountains', image: IMG.karnaprayag, images: [IMG.karnaprayag, IMG.scenic, IMG.promo4],
    isFixture: true,
  },
];

export const EXPLORE_FIXTURES: ExploreCatalog = {
  states: STATES,
  cities: CITIES,
  destinations: DESTINATIONS,
};

/** Categories actually present in a dataset — chips are derived, never hardcoded. */
export function categoriesInCatalog(catalog: ExploreCatalog): DestinationCategory[] {
  const present = new Set<DestinationCategory>();
  for (const d of catalog.destinations) if (d.category) present.add(d.category);
  return EXPLORE_CATEGORIES.map((c) => c.id).filter((id) => present.has(id));
}

function normalize(query: string): string {
  return query.trim().toLowerCase();
}

function matches(query: string, ...fields: (string | undefined)[]): boolean {
  return fields.some((f) => f?.toLowerCase().includes(query));
}

/**
 * Pure catalog search across states, cities and destinations.
 * Case-insensitive, whitespace-trimmed; matches names, parent
 * state/city names and category labels.
 */
export function searchExploreCatalog(query: string, catalog: ExploreCatalog): ExploreSearchResults {
  const q = normalize(query);
  const empty: ExploreSearchResults = { states: [], cities: [], destinations: [] };
  if (!q) return empty;

  const categoryText = (c?: DestinationCategory) => (c ? categoryLabel(c)?.toLowerCase() : undefined);

  return {
    states: catalog.states.filter((s) => matches(q, s.name, s.tagline, s.description)),
    cities: catalog.cities.filter((c) => matches(q, c.name, c.stateName, c.tagline, c.description)),
    destinations: catalog.destinations.filter((d) =>
      matches(q, d.name, d.stateName, d.cityName, d.tagline, d.description, categoryText(d.category))
    ),
  };
}

/** Look up a catalog record by slug or id (detail routes accept either). */
export function findState(catalog: ExploreCatalog, key: string): ExploreState | undefined {
  return catalog.states.find((s) => s.slug === key || s.id === key);
}
export function findCity(catalog: ExploreCatalog, key: string): ExploreCity | undefined {
  return catalog.cities.find((c) => c.slug === key || c.id === key);
}
export function findDestination(catalog: ExploreCatalog, key: string): ExploreDestination | undefined {
  return catalog.destinations.find((d) => d.slug === key || d.id === key);
}
