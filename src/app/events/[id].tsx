import { useLocalSearchParams } from 'expo-router';

import { EventDetailScreen } from '@/components/travel/screens/EventDetailScreen';

export default function Screen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <EventDetailScreen id={typeof id === 'string' ? id : ''} />;
}
