import { useLocalSearchParams } from 'expo-router';

import { LocationDetailView } from '@/components/explore/LocationDetailView';

export default function CityDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <LocationDetailView kind="city" slug={Array.isArray(slug) ? slug[0] : (slug ?? '')} />;
}
