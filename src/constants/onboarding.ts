export type OnboardingSlideData = {
  id: string;
  image: number;
  title: string;
  description: string;
};

export const ONBOARDING_SLIDES: OnboardingSlideData[] = [
  {
    id: 'discover',
    image: require('@/assets/images/onboarding-1.jpg'),
    title: 'Discover Incredible India',
    description:
      'Explore beautiful destinations, breathtaking landscapes and unforgettable travel experiences.',
  },
  {
    id: 'plan',
    image: require('@/assets/images/onboarding-2.jpg'),
    title: 'Plan Your Perfect Trip',
    description:
      'Discover hotels, homestays, transportation and holiday packages in one place.',
  },
  {
    id: 'confidence',
    image: require('@/assets/images/onboarding-3.jpg'),
    title: 'Travel With Confidence',
    description:
      'Manage your journeys, access booking details and get support throughout your trip.',
  },
];
