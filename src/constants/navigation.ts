import type { IconName } from './icons';

export type TabRoute = {
  name: string;
  title: string;
  tabBarLabel: string;
  icon: IconName;
};

export const TABS: TabRoute[] = [
  { name: 'index', title: 'Home', tabBarLabel: 'Home', icon: 'home' },
  { name: 'explore', title: 'Explore', tabBarLabel: 'Explore', icon: 'explore' },
  { name: 'trips', title: 'My Trips', tabBarLabel: 'Trips', icon: 'trips' },
  { name: 'support', title: 'Support', tabBarLabel: 'Support', icon: 'support' },
  { name: 'profile', title: 'Profile', tabBarLabel: 'Profile', icon: 'profile' },
];
