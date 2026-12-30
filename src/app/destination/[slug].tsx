import { useLocalSearchParams } from 'expo-router';

import { LocationDetailView } from '@/components/explore/LocationDetailView';

export default function DestinationDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <LocationDetailView kind="destination" slug={Array.isArray(slug) ? slug[0] : (slug ?? '')} />;
}
