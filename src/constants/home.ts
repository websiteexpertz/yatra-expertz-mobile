import type { HomeData } from '@/types/home';

/**
 * DEVELOPMENT-ONLY fixtures for the Home screen.
 *
 * - Banner taglines are the real taglines used on yatraexpertz.com.
 * - Destination names follow the website's own destination catalog pairings.
 * - Stay/package entries are generic fixtures (`isFixture: true`) — they are
 *   NOT live properties or packages and must never be presented as such.
 * - Offers are intentionally empty unless a verified promotion exists.
 */
export const HOME_FIXTURES: HomeData = {
  banners: [
    {
      id: 'banner-1',
      image: require('@/assets/images/promo-1.jpg'),
      title: 'Your Dream Destination Is Just a Journey Away.',
      subtitle: 'Flights, stays, trains, cabs and holiday packages',
      ctaLabel: 'Explore',
    },
    {
      id: 'banner-2',
      image: require('@/assets/images/promo-2.jpg'),
      title: 'From Mountains to Beaches, We Take You Everywhere.',
      ctaLabel: 'Explore',
    },
    {
      id: 'banner-3',
      image: require('@/assets/images/promo-3.jpg'),
      title: 'Safar Aapka, Planning Hamari!',
      ctaLabel: 'Explore',
    },
    {
      id: 'banner-4',
      image: require('@/assets/images/promo-4.jpg'),
      title: 'Your Travel Dreams, Our Expert Planning.',
      ctaLabel: 'Explore',
    },
  ],
  destinations: [
    { id: 'dest-khirsu', name: 'Khirsu', state: 'Uttarakhand', image: require('@/assets/images/dest-khirsu.jpg') },
    { id: 'dest-binsar', name: 'Binsar', state: 'Uttarakhand', image: require('@/assets/images/dest-binsar.jpg') },
    { id: 'dest-munsiyari', name: 'Munsiyari', state: 'Uttarakhand', image: require('@/assets/images/onboarding-1.jpg') },
    { id: 'dest-gokarna', name: 'Gokarna', state: 'Karnataka', image: require('@/assets/images/onboarding-3.jpg') },
    { id: 'dest-spiti', name: 'Spiti Valley', state: 'Himachal Pradesh', image: require('@/assets/images/dest-spiti.jpg') },
    { id: 'dest-karnaprayag', name: 'Karnaprayag', state: 'Uttarakhand', image: require('@/assets/images/dest-karnaprayag.jpg') },
  ],
  stays: [
    { id: 'stay-1', kind: 'homestay', name: 'Valley View Homestay', location: 'Uttarakhand', image: require('@/assets/images/stay-1.jpg'), isFixture: true },
    { id: 'stay-2', kind: 'hotel', name: 'Hillside Comfort Hotel', location: 'Uttarakhand', image: require('@/assets/images/stay-2.jpg'), isFixture: true },
    { id: 'stay-3', kind: 'homestay', name: 'Riverside Homestay', location: 'Uttarakhand', image: require('@/assets/images/stay-3.jpg'), isFixture: true },
    { id: 'stay-4', kind: 'hotel', name: 'Himachal View Resort', location: 'Himachal Pradesh', image: require('@/assets/images/stay-4.jpg'), isFixture: true },
  ],
  packages: [
    { id: 'pkg-1', title: 'Kedarnath Yatra Package', destination: 'Uttarakhand', duration: '6N / 7D', image: require('@/assets/images/package-tour.jpg'), isFixture: true },
    { id: 'pkg-2', title: 'Manali Weekend Escape', destination: 'Himachal Pradesh', duration: '3N / 4D', image: require('@/assets/images/package-wedding.jpg'), isFixture: true },
    { id: 'pkg-3', title: 'Rishikesh Adventure Week', destination: 'Uttarakhand', duration: '7N / 8D', image: require('@/assets/images/package-luxury.jpg'), isFixture: true },
  ],
  offers: [],
};
