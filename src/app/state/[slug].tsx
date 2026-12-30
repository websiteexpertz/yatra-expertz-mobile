import { useLocalSearchParams } from 'expo-router';

import { LocationDetailView } from '@/components/explore/LocationDetailView';

export default function StateDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <LocationDetailView kind="state" slug={Array.isArray(slug) ? slug[0] : (slug ?? '')} />;
}
