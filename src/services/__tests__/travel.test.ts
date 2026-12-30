/* eslint-disable import/first -- jest.mock factories must precede imports */

jest.mock('@/services/sessionManager', () => ({
  getAccessToken: jest.fn(() => null),
}));

import { normalizePackage } from '@/services/packagesApi';
import { eventStatus, normalizeEvent, normalizeExperience } from '@/services/eventsApi';
import { normalizeOffer, offerPropertyRoute } from '@/services/offersApi';
import { getEnvironment, __resetEnvironmentForTests } from '@/config/environment';

describe('normalizePackage', () => {
  const raw = {
    _id: '64b1f0a2c3d4e5f6a7b8c9d0',
    title: 'Spiti Valley Explorer',
    description: '7N/8D Himalayan circuit',
    duration: '8D/7N',
    startingPoint: 'Manali',
    category: 'Adventure',
    badge: 'Bestseller',
    image: '/uploads/pkg.jpg',
    gallery: ['/uploads/p1.jpg', '/uploads/p2.jpg'],
    price: 34999,
    currency: 'INR',
    featured: true,
    inclusions: ['Stay', 'Transfers'],
    exclusions: ['Flights'],
    itinerary: [{ day: 1, title: 'Arrive Manali', destination: 'Manali', description: 'Pick up' }],
    importantNotes: ['Carry ID'],
    refundTiers: [{ timeframe: '7+ days', refundInfo: '80% refund' }],
    customFields: [{ section: 'overview', fieldName: 'Group size', value: '2-12' }],
  };

  it('maps verified fields and resolves media paths', () => {
    const p = normalizePackage(raw);
    expect(p).not.toBeNull();
    expect(p!.id).toBe(raw._id);
    expect(p!.title).toBe('Spiti Valley Explorer');
    expect(p!.price).toBe(34999);
    expect(p!.gallery).toHaveLength(2);
    expect(p!.gallery![0]).toContain('/uploads/p1.jpg');
    expect(p!.itinerary).toHaveLength(1);
    expect(p!.customFields).toHaveLength(1);
  });

  it('treats missing/invalid price as price-on-request', () => {
    expect(normalizePackage({ ...raw, price: null })!.price).toBeUndefined();
    expect(normalizePackage({ ...raw, price: 0 })!.price).toBeUndefined();
    expect(normalizePackage({ ...raw, price: 'abc' })!.price).toBeUndefined();
  });

  it('rejects records without id or title', () => {
    expect(normalizePackage({ title: 'x' })).toBeNull();
    expect(normalizePackage({ _id: 'abc' })).toBeNull();
    expect(normalizePackage(null)).toBeNull();
  });
});

describe('normalizeEvent + eventStatus', () => {
  const raw = {
    _id: 'evt1',
    eventName: 'Rajasthan Food Festival',
    startDate: '2030-01-10T00:00:00.000Z',
    endDate: '2030-01-12T00:00:00.000Z',
    city: 'Jaipur',
    locations: [{ city: 'Jaipur', state: 'Rajasthan' }],
    ticketPrice: 0,
  };

  it('normalizes events and derives lifecycle from dates', () => {
    const e = normalizeEvent(raw)!;
    expect(e.name).toBe('Rajasthan Food Festival');
    expect(e.ticketPrice).toBe(0);
    expect(eventStatus(e)).toBe('upcoming');
    expect(eventStatus({ ...e, startDate: '2000-01-01', endDate: '2000-01-02' })).toBe('past');
    expect(
      eventStatus({ ...e, startDate: new Date(Date.now() - 86400000).toISOString(), endDate: new Date(Date.now() + 86400000).toISOString() })
    ).toBe('ongoing');
  });

  it('handles missing dates honestly', () => {
    const e = normalizeEvent({ _id: 'x', name: 'Undated' })!;
    expect(eventStatus(e)).toBe('upcoming');
  });
});

describe('normalizeExperience', () => {
  it('maps destination experience entries', () => {
    const e = normalizeExperience({
      _id: 'exp1',
      title: 'Amber Fort Sound & Light',
      destinationLevel: 'city',
      stateName: 'Rajasthan',
      cityName: 'Jaipur',
      category: 'attractions',
      categoryDetails: { duration: '1 hour', cost: '₹200' },
      googleMapsUrl: 'https://maps.example.com/x',
    })!;
    expect(e.title).toBe('Amber Fort Sound & Light');
    expect(e.destinationLevel).toBe('city');
    expect(e.categoryDetails?.duration).toBe('1 hour');
  });
});

describe('normalizeOffer + routing', () => {
  it('requires propertyId/propertyType/title', () => {
    expect(
      normalizeOffer({ _id: 'd1', propertyId: 'p1', propertyType: 'hotel', title: '20% Off', discountedPrice: 8000 })
    ).not.toBeNull();
    expect(normalizeOffer({ _id: 'd2', title: 'No property' })).toBeNull();
  });

  it('routes only to internal hotel/homestay detail paths', () => {
    const o = normalizeOffer({ _id: 'd1', propertyId: 'p1', propertyType: 'homestay', title: 'T', propertyName: 'H' })!;
    expect(offerPropertyRoute(o)).toBe('/homestays/p1');
    const h = normalizeOffer({ _id: 'd2', propertyId: 'h2', propertyType: 'hotel', title: 'T' })!;
    expect(offerPropertyRoute(h)).toBe('/hotels/h2');
  });
});

describe('Phase 10 environment gates', () => {
  const KEYS = [
    'EXPO_PUBLIC_APP_ENV',
    'EXPO_PUBLIC_DATA_SOURCE',
    'EXPO_PUBLIC_ACCOMMODATION_DATA_SOURCE',
    'EXPO_PUBLIC_TRANSPORT_DATA_SOURCE',
    'EXPO_PUBLIC_PACKAGES_DATA_SOURCE',
    'EXPO_PUBLIC_EVENTS_DATA_SOURCE',
    'EXPO_PUBLIC_OFFERS_DATA_SOURCE',
    'EXPO_PUBLIC_TRIPS_DATA_SOURCE',
    'EXPO_PUBLIC_SUPPORT_DATA_SOURCE',
    'EXPO_PUBLIC_AUTH_DATA_SOURCE',
    'EXPO_PUBLIC_API_BASE_URL',
    'EXPO_PUBLIC_AUTH_MOCK',
  ];
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const k of KEYS) {
      saved[k] = process.env[k];
      delete process.env[k];
    }
    __resetEnvironmentForTests();
  });
  afterAll(() => {
    for (const k of KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    __resetEnvironmentForTests();
  });

  it('defaults all Phase 10 sources to fixtures', () => {
    delete process.env.EXPO_PUBLIC_PACKAGES_DATA_SOURCE;
    delete process.env.EXPO_PUBLIC_EVENTS_DATA_SOURCE;
    delete process.env.EXPO_PUBLIC_OFFERS_DATA_SOURCE;
    const env = getEnvironment();
    expect(env.packagesDataSource).toBe('fixtures');
    expect(env.eventsDataSource).toBe('fixtures');
    expect(env.offersDataSource).toBe('fixtures');
    expect(env.tripsDataSource).toBe('fixtures');
    expect(env.supportDataSource).toBe('fixtures');
  });

  it('rejects api selection without a valid approved origin', () => {
    process.env.EXPO_PUBLIC_PACKAGES_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://evil.example.com';
    const env = getEnvironment();
    expect(env.packagesDataSource).toBe('fixtures');
    expect(env.apiRejectionReason).toMatch(/allowlist/i);
  });

  it('activates per-module api mode with an approved origin', () => {
    process.env.EXPO_PUBLIC_PACKAGES_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_EVENTS_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://192.168.29.75:3443';
    const env = getEnvironment();
    expect(env.packagesDataSource).toBe('api');
    expect(env.eventsDataSource).toBe('api');
    // Offers flag unset → stays fixtures even though origin is valid.
    expect(env.offersDataSource).toBe('fixtures');
    expect(env.tripsDataSource).toBe('fixtures');
    expect(env.supportDataSource).toBe('fixtures');
  });
});
