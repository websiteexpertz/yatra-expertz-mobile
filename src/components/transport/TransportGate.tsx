import type { ReactNode } from 'react';

import { EmptyState } from '@/components/ui/EmptyState';
import { TRANSPORT_API_ENABLED } from '@/services/transportApi';

/**
 * Honest gate for Phase 9 transport modules. When the transport data
 * source is not enabled (fixtures mode / rejected origin) the module
 * shows an explicit unavailable state — never fake inventory or fares.
 */
export function TransportGate({ children, kindLabel }: { children: ReactNode; kindLabel: string }) {
  if (TRANSPORT_API_ENABLED) return <>{children}</>;
  return (
    <EmptyState
      icon="wifiOff"
      title={`${kindLabel} is not connected`}
      message="Live transportation services are not configured for this build. Please try again later."
    />
  );
}
