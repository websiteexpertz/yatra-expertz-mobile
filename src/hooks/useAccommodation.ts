import { useCallback, useEffect, useRef, useState } from 'react';

import {
  fetchAvailability,
  fetchProperties,
  fetchProperty,
} from '@/services/accommodationApi';
import type { AccommodationKind, AvailabilityInfo, PropertySummary } from '@/types/accommodation';

export type AsyncState<T> = {
  data: T;
  status: 'loading' | 'ready' | 'error';
  refresh: () => Promise<void>;
};

function useAsync<T>(loader: (signal: AbortSignal) => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const mounted = useRef(true);
  const loaderRef = useRef(loader);

  useEffect(() => {
    loaderRef.current = loader;
  });

  const run = useCallback(async () => {
    setStatus('loading');
    try {
      const controller = new AbortController();
      const result = await loaderRef.current(controller.signal);
      if (mounted.current) {
        setData(result);
        setStatus('ready');
      }
    } catch {
      if (mounted.current) setStatus('error');
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    // Deferred so state updates never run synchronously inside the effect body.
    const kickoff = Promise.resolve().then(() => run());
    return () => {
      mounted.current = false;
      void kickoff;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data: data as T, status, refresh: run };
}

export function useProperties(kind: AccommodationKind) {
  return useAsync<PropertySummary[]>(
    (signal) => fetchProperties(kind, signal),
    [kind]
  );
}

export function useProperty(kind: AccommodationKind, id: string | undefined) {
  return useAsync<PropertySummary | null>(
    (signal) => (id ? fetchProperty(kind, id, signal) : Promise.resolve(null)),
    [kind, id]
  );
}

export function useAvailability(kind: AccommodationKind, propertyId: string | undefined, roomId?: string) {
  const empty: AvailabilityInfo = {
    propertyId: propertyId ?? '',
    status: 'unknown',
    nightlyPrice: 0,
    totalInventory: 0,
    bookedDates: [],
    occupancyByDate: {},
    rooms: [],
  };
  return useAsync<AvailabilityInfo>(
    (signal) =>
      propertyId
        ? fetchAvailability(kind, propertyId, roomId, signal)
        : Promise.resolve(empty),
    [kind, propertyId, roomId]
  );
}
