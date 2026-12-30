import { useLocalSearchParams } from 'expo-router';

import { PackageDetailScreen } from '@/components/travel/screens/PackageDetailScreen';

export default function Screen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <PackageDetailScreen id={typeof id === 'string' ? id : ''} />;
}
