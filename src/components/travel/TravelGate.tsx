import type { ReactNode } from 'react';

import { EmptyState } from '@/components/ui/EmptyState';

/**
 * Honest gate for Phase 10 travel modules. When a module's data source is
 * not enabled (fixtures mode / rejected origin) it shows an explicit
 * unavailable state — never fake catalog content.
 */
export function TravelGate({
  enabled,
  children,
  moduleLabel,
}: {
  enabled: boolean;
  children: ReactNode;
  moduleLabel: string;
}) {
  if (enabled) return <>{children}</>;
  return (
    <EmptyState
      icon="wifiOff"
      title={`${moduleLabel} is not connected`}
      message="Live travel services are not configured for this build. Please try again later."
    />
  );
}
