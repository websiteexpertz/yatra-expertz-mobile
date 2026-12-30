import { useLocalSearchParams } from 'expo-router';

import { TripDetailScreen } from '@/components/trips/TripDetailScreen';

export default function Screen() {
  const { key } = useLocalSearchParams<{ key?: string }>();
  return <TripDetailScreen tripKey={typeof key === 'string' ? key : ''} />;
}
