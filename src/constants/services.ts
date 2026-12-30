import type { IconName } from './icons';

export type TravelService = {
  id: string;
  label: string;
  icon: IconName;
};

/** Eight primary travel services shown on the Home screen grid (4 columns x 2 rows). */
export const TRAVEL_SERVICES: TravelService[] = [
  { id: 'flights', label: 'Flights', icon: 'flights' },
  { id: 'hotels', label: 'Hotels', icon: 'hotels' },
  { id: 'homestays', label: 'Homestays', icon: 'homestays' },
  { id: 'trains', label: 'Trains', icon: 'trains' },
  { id: 'buses', label: 'Buses', icon: 'buses' },
  { id: 'cabs', label: 'Cabs', icon: 'cabs' },
  { id: 'packages', label: 'Packages', icon: 'packages' },
  { id: 'more', label: 'More', icon: 'more' },
];

export type DemoDestination = {
  id: string;
  name: string;
  state: string;
  image: number;
};

/**
 * Synthetic development-only sample data for component previews.
 * These are NOT real traveller records or live inventory.
 */
export const DEMO_DESTINATIONS: DemoDestination[] = [
  { id: 'demo-1', name: 'Manali', state: 'Himachal Pradesh', image: require('@/assets/images/scenic-header.webp') },
  { id: 'demo-2', name: 'Nainital', state: 'Uttarakhand', image: require('@/assets/images/scenic-header.webp') },
];
