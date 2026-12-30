import type { AvailabilityInfo, PropertyRoom, PropertySummary } from '@/types/accommodation';

/**
 * DEVELOPMENT-ONLY accommodation fixtures.
 *
 * Every record is synthetic test data (`isFixture: true`) — these are NOT
 * real properties, rates or inventory. They exist so the accommodation UI
 * can be exercised without the isolated backend and must never be
 * presented as verified live data.
 */

const STAY_IMAGES = [
  require('@/assets/images/stay-1.jpg'),
  require('@/assets/images/stay-2.jpg'),
  require('@/assets/images/stay-3.jpg'),
  require('@/assets/images/stay-4.jpg'),
];
const img = (n: number) => STAY_IMAGES[(n - 1) % STAY_IMAGES.length];

function room(partial: Partial<PropertyRoom> & Pick<PropertyRoom, 'id' | 'name' | 'price'>): PropertyRoom {
  return { amenities: [], images: [], ...partial };
}

export const ACCOMMODATION_FIXTURES: PropertySummary[] = [
  {
    id: 'fixture-hotel-1',
    kind: 'hotel',
    bookingType: 'hotel',
    name: 'Valley Comfort Hotel (Fixture)',
    location: 'Mussoorie, Uttarakhand',
    city: 'Mussoorie',
    state: 'Uttarakhand',
    image: img(2),
    images: [img(2), img(4)],
    price: 4200,
    rating: 4.2,
    reviews: 128,
    amenities: ['Wi-Fi', 'Breakfast', 'Parking'],
    rooms: [
      room({ id: 'r1', name: 'Deluxe Room', type: 'Deluxe', price: 4200, availability: 4, maxGuests: 2, bedType: 'Queen Bed', roomView: 'Valley View', mealPlan: 'Breakfast included', images: [img(2)] }),
      room({ id: 'r2', name: 'Family Suite', type: 'Suite', price: 6800, availability: 2, maxGuests: 4, bedType: '2 Queen Beds', roomView: 'Mountain View', mealPlan: 'Breakfast included', images: [img(4)] }),
    ],
    checkInTime: '12:00',
    checkOutTime: '10:00',
    isFixture: true,
  },
  {
    id: 'fixture-hotel-2',
    kind: 'hotel',
    bookingType: 'hotel',
    name: 'Riverside Grand Hotel (Fixture)',
    location: 'Rishikesh, Uttarakhand',
    city: 'Rishikesh',
    state: 'Uttarakhand',
    image: img(4),
    images: [img(4)],
    price: 5500,
    rating: 4.6,
    reviews: 342,
    amenities: ['Wi-Fi', 'Pool', 'Restaurant', 'Spa'],
    rooms: [
      room({ id: 'r1', name: 'River View Room', type: 'Deluxe', price: 5500, availability: 3, maxGuests: 2, bedType: 'King Bed', roomView: 'River View', images: [img(4)] }),
    ],
    checkInTime: '13:00',
    checkOutTime: '11:00',
    isFixture: true,
  },
  {
    id: 'fixture-homestay-1',
    kind: 'homestay',
    bookingType: 'homestay',
    name: 'Cedar Hollow Homestay (Fixture)',
    location: 'Binsar, Uttarakhand',
    city: 'Binsar',
    state: 'Uttarakhand',
    image: img(1),
    images: [img(1), img(3)],
    price: 3800,
    rating: 4.8,
    reviews: 96,
    amenities: ['Wi-Fi', 'Home-cooked meals', 'Bonfire'],
    rooms: [],
    maxGuests: 6,
    hostName: 'Fixture Host',
    isFixture: true,
  },
  {
    id: 'fixture-homestay-2',
    kind: 'homestay',
    bookingType: 'homestay',
    name: 'Pine Trail Homestay (Fixture)',
    location: 'Nainital, Uttarakhand',
    city: 'Nainital',
    state: 'Uttarakhand',
    image: img(3),
    images: [img(3)],
    price: 2900,
    rating: 4.4,
    reviews: 57,
    amenities: ['Wi-Fi', 'Parking'],
    rooms: [],
    maxGuests: 4,
    hostName: 'Fixture Host',
    isFixture: true,
  },
  {
    id: 'fixture-luxury-1',
    kind: 'luxury',
    bookingType: 'hotel',
    name: 'Himalayan Vista Resort (Fixture)',
    location: 'Shimla, Himachal Pradesh',
    city: 'Shimla',
    state: 'Himachal Pradesh',
    image: img(4),
    images: [img(4), img(2)],
    price: 14500,
    rating: 4.9,
    reviews: 210,
    amenities: ['Wi-Fi', 'Pool', 'Spa', 'Fine dining', 'Valley View'],
    isLuxury: true,
    rooms: [
      room({ id: 'r1', name: 'Executive Villa', type: 'Villa', price: 14500, availability: 1, maxGuests: 4, bedType: 'King Bed', roomView: 'Valley View', mealPlan: 'All meals', images: [img(4)] }),
    ],
    checkInTime: '14:00',
    checkOutTime: '12:00',
    isFixture: true,
  },
  {
    id: 'fixture-hotel-blocked',
    kind: 'hotel',
    bookingType: 'hotel',
    name: 'Highland Stay Hotel (Fixture)',
    location: 'Manali, Himachal Pradesh',
    city: 'Manali',
    state: 'Himachal Pradesh',
    image: img(2),
    images: [img(2)],
    price: 3600,
    rating: 3.9,
    reviews: 41,
    amenities: ['Wi-Fi', 'Parking'],
    rooms: [
      room({ id: 'r1', name: 'Standard Room', type: 'Standard', price: 3600, availability: 3, maxGuests: 2, images: [img(2)] }),
    ],
    isFixture: true,
  },
];

/** Fixture availability — deterministic, clearly dev-only. */
export function fixtureAvailability(property: PropertySummary, roomId?: string): AvailabilityInfo {
  const today = new Date();
  const bookedDates: string[] = [];
  // Block a fixed demo window so the calendar shows an unavailable range.
  for (let i = 3; i < 8; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    bookedDates.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    );
  }
  const target = roomId
    ? property.rooms.find((r) => r.id === roomId)
    : property.rooms[0];
  return {
    propertyId: property.id,
    status: 'ok',
    nightlyPrice: target?.price ?? property.price,
    totalInventory: target?.availability ?? (property.rooms.length > 0 ? 5 : 1),
    bookedDates,
    occupancyByDate: {},
    rooms: property.rooms.map((r) => ({ id: r.id, type: r.type, price: r.price, availability: r.availability ?? 1 })),
  };
}
