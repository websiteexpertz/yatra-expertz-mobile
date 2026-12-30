import {
  collectAmenities,
  estimateStayTotal,
  filterProperties,
  normalizeProperty,
  propertyMatchesDestination,
  propertyMatchesStay,
  sortProperties,
} from '@/services/accommodationApi';
import { ACCOMMODATION_FIXTURES } from '@/constants/accommodationFixtures';
import type { PropertySummary, StaySearchParams } from '@/types/accommodation';

const baseSearch: StaySearchParams = { adults: 2, children: 0, rooms: 1 };
const noFilters = { amenities: [] };

function makeProperty(overrides: Partial<PropertySummary> = {}): PropertySummary {
  return {
    id: 'p1',
    kind: 'hotel',
    bookingType: 'hotel',
    name: 'Test Hotel',
    location: 'Goa, India',
    city: 'Goa',
    state: 'Goa',
    image: 'https://img.example/1.jpg',
    images: ['https://img.example/1.jpg'],
    price: 3000,
    rating: 4.2,
    reviews: 10,
    amenities: ['Wi-Fi', 'Pool'],
    rooms: [],
    isFixture: true,
    ...overrides,
  };
}

describe('normalizeProperty', () => {
  it('normalizes a built-in hotel document', () => {
    const raw = {
      _id: '64f1a2b3c4d5e6f7a8b9c0d1',
      name: 'Sea View Hotel',
      city: 'Goa',
      state: 'Goa',
      location: 'North Goa',
      price: 4500,
      rating: 4.5,
      reviews: 120,
      amenities: ['Wi-Fi', 'Restaurant'],
      image: '/uploads/sea.jpg',
      rooms: [
        { id: 'r1', type: 'Deluxe', price: 4500, availability: 4, maxGuests: 2 },
        { id: 'r2', name: 'Suite', price: 9000, availability: 2 },
      ],
      checkInTime: '2:00 PM',
      active: true,
    };
    const p = normalizeProperty(raw, 'hotel');
    expect(p).not.toBeNull();
    expect(p!.id).toBe('64f1a2b3c4d5e6f7a8b9c0d1');
    expect(p!.kind).toBe('hotel');
    expect(p!.bookingType).toBe('hotel');
    expect(p!.price).toBe(4500);
    expect(p!.rooms).toHaveLength(2);
    expect(p!.rooms[0].name).toBe('Deluxe');
    expect(p!.rooms[1].name).toBe('Suite');
    expect(p!.checkInTime).toBe('2:00 PM');
    expect(p!.isFixture).toBe(false);
  });

  it('normalizes an owner-property document (propertyName/images mapping)', () => {
    const raw = {
      _id: '64f1a2b3c4d5e6f7a8b9c0d2',
      propertyName: 'Owner Villa',
      type: 'homestay',
      status: 'approved',
      city: 'Munnar',
      state: 'Kerala',
      address: 'Tea Estate Road',
      images: ['https://img.example/villa.jpg'],
      amenities: [{ name: 'Kitchen' }],
      price: 6000,
      rooms: [],
    };
    const p = normalizeProperty(raw, 'homestay');
    expect(p!.name).toBe('Owner Villa');
    expect(p!.bookingType).toBe('homestay');
    expect(p!.amenities).toEqual(['Kitchen']);
    expect(p!.images[0]).toContain('villa.jpg');
  });

  it('returns null for documents without an id', () => {
    expect(normalizeProperty({ name: 'No ID' }, 'hotel')).toBeNull();
    expect(normalizeProperty(null, 'hotel')).toBeNull();
    expect(normalizeProperty('string', 'hotel')).toBeNull();
  });

  it('derives price from the cheapest room when property price is absent', () => {
    const raw = {
      _id: '64f1a2b3c4d5e6f7a8b9c0d3',
      name: 'Rooms Only Inn',
      rooms: [
        { id: 'a', type: 'A', price: 5000 },
        { id: 'b', type: 'B', price: 2500 },
      ],
    };
    const p = normalizeProperty(raw, 'hotel');
    expect(p!.price).toBe(2500);
  });
});

describe('propertyMatchesDestination', () => {
  const p = makeProperty({ location: 'Assagao, Goa', city: 'Assagao', state: 'Goa' });

  it('matches empty and partial destinations case-insensitively', () => {
    expect(propertyMatchesDestination(p, undefined)).toBe(true);
    expect(propertyMatchesDestination(p, '')).toBe(true);
    expect(propertyMatchesDestination(p, 'goa')).toBe(true);
    expect(propertyMatchesDestination(p, 'Assagao')).toBe(true);
  });

  it('requires every comma-separated term to match', () => {
    expect(propertyMatchesDestination(p, 'Assagao, Goa')).toBe(true);
    expect(propertyMatchesDestination(p, 'Goa, Kerala')).toBe(false);
    expect(propertyMatchesDestination(p, 'Mumbai')).toBe(false);
  });
});

describe('filterProperties', () => {
  const list = [
    makeProperty({ id: 'a', price: 1000, rating: 3.5, amenities: ['Wi-Fi'] }),
    makeProperty({ id: 'b', price: 5000, rating: 4.8, amenities: ['Wi-Fi', 'Pool'] }),
    makeProperty({ id: 'c', price: 9000, rating: 4.9, amenities: ['Pool'], city: 'Kerala', state: 'Kerala', location: 'Munnar, Kerala' }),
  ];

  it('applies price bounds inclusively', () => {
    const out = filterProperties(list, baseSearch, { ...noFilters, minPrice: 1000, maxPrice: 5000 });
    expect(out.map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('applies rating and amenity filters conjunctively', () => {
    const out = filterProperties(list, baseSearch, { amenities: ['Pool'], minRating: 4.8 });
    expect(out.map((p) => p.id)).toEqual(['b', 'c']);
  });

  it('applies destination filtering', () => {
    const out = filterProperties(list, { ...baseSearch, destination: 'Kerala' }, noFilters);
    expect(out.map((p) => p.id)).toEqual(['c']);
  });

  it('does not filter on dates at listing level (verified per-property)', () => {
    const search: StaySearchParams = { ...baseSearch, checkIn: '2026-01-10', checkOut: '2026-01-12' };
    expect(propertyMatchesStay(list[0], search)).toBe(true);
    expect(filterProperties(list, search, noFilters)).toHaveLength(3);
  });
});

describe('sortProperties', () => {
  const list = [
    makeProperty({ id: 'mid', price: 3000, rating: 4.0, popular: false }),
    makeProperty({ id: 'cheap', price: 1000, rating: 3.0, popular: false }),
    makeProperty({ id: 'dear', price: 9000, rating: 4.9, popular: true }),
  ];

  it('sorts by price ascending and descending', () => {
    expect(sortProperties(list, 'price_asc').map((p) => p.id)).toEqual(['cheap', 'mid', 'dear']);
    expect(sortProperties(list, 'price_desc').map((p) => p.id)).toEqual(['dear', 'mid', 'cheap']);
  });

  it('sorts by genuine rating', () => {
    expect(sortProperties(list, 'rating').map((p) => p.id)).toEqual(['dear', 'mid', 'cheap']);
  });

  it('recommended prefers popular then rating', () => {
    expect(sortProperties(list, 'recommended')[0].id).toBe('dear');
  });

  it('does not mutate the input array', () => {
    const copy = [...list];
    sortProperties(list, 'price_asc');
    expect(list.map((p) => p.id)).toEqual(copy.map((p) => p.id));
  });
});

describe('collectAmenities', () => {
  it('returns sorted unique amenities', () => {
    const out = collectAmenities([
      makeProperty({ amenities: ['Pool', 'Wi-Fi'] }),
      makeProperty({ amenities: ['Wi-Fi', 'Gym'] }),
    ]);
    expect(out).toEqual(['Gym', 'Pool', 'Wi-Fi']);
  });
});

describe('estimateStayTotal (client estimate only)', () => {
  it('computes nightly rate × nights × rooms', () => {
    expect(estimateStayTotal(3000, 3, 2)).toBe(18000);
  });

  it('returns 0 for invalid rates and floors counts', () => {
    expect(estimateStayTotal(0, 3, 1)).toBe(0);
    expect(estimateStayTotal(-5, 3, 1)).toBe(0);
    expect(estimateStayTotal(1000, 0, 1)).toBe(0);
    expect(estimateStayTotal(1000, 2, 0)).toBe(2000); // rooms floored to min 1
  });
});

describe('fixture catalog', () => {
  it('exposes hotels, homestays and at least one luxury property', () => {
    expect(ACCOMMODATION_FIXTURES.some((p) => p.kind === 'hotel')).toBe(true);
    expect(ACCOMMODATION_FIXTURES.some((p) => p.kind === 'homestay')).toBe(true);
    expect(ACCOMMODATION_FIXTURES.some((p) => p.isLuxury)).toBe(true);
    for (const p of ACCOMMODATION_FIXTURES) {
      expect(p.isFixture).toBe(true);
      expect(p.id).toBeTruthy();
      expect(p.name).toBeTruthy();
    }
  });
});
