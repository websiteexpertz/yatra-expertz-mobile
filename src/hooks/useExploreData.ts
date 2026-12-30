import { useCallback, useEffect, useRef, useState } from 'react';

import { EXPLORE_FIXTURES } from '@/constants/explore';
import {
  EXPLORE_API_ENABLED,
  fetchDestinationsByState,
  fetchStateNames,
  normalizeCity,
  normalizeStateNames,
} from '@/services/exploreApi';
import type { ExploreCatalog, ExploreCity, ExploreState } from '@/types/explore';

export type ExploreStatus = 'loading' | 'ready' | 'error';

export type UseExploreDataResult = {
  catalog: ExploreCatalog;
  status: ExploreStatus;
  /** True when the payload comes from local fixtures, not the backend. */
  usingFixtures: boolean;
  refreshing: boolean;
  refresh: () => Promise<void>;
};

const EMPTY: ExploreCatalog = { states: [], cities: [], destinations: [] };

/**
 * Explore data source — same safety model as useHomeData:
 * - EXPO_PUBLIC_API_BASE_URL configured → read-only live catalog fetch.
 * - Otherwise → local development fixtures (real website catalog names,
 *   representative imagery, `isFixture` flagged).
 * Live failures surface as `error`; they never silently fall back to
 * fixtures, so dev data is never mistaken for production inventory.
 */
export function useExploreData(): UseExploreDataResult {
  const [catalog, setCatalog] = useState<ExploreCatalog>(EMPTY);
  const [status, setStatus] = useState<ExploreStatus>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const mounted = useRef(true);
  const inflight = useRef(false);

  const load = useCallback(async (isRefresh: boolean) => {
    if (inflight.current) return;
    inflight.current = true;
    if (isRefresh) setRefreshing(true);
    try {
      if (EXPLORE_API_ENABLED) {
        // Live catalog: states from the verified endpoint, then cities per
        // state. Destinations/hero/experiences load per detail screen.
        const names = await fetchStateNames();
        const states: ExploreState[] = normalizeStateNames(names);
        const perState = await Promise.allSettled(
          names.slice(0, 20).map((name) => fetchDestinationsByState(name))
        );
        const cities: ExploreCity[] = [];
        for (const res of perState) {
          if (res.status !== 'fulfilled') continue;
          for (const d of res.value) {
            const city = normalizeCity(d);
            if (city) cities.push(city);
          }
        }
        if (mounted.current) {
          setCatalog({ states, cities, destinations: [] });
          setStatus('ready');
        }
      } else {
        await new Promise((r) => setTimeout(r, isRefresh ? 400 : 250));
        if (mounted.current) {
          setCatalog(EXPLORE_FIXTURES);
          setStatus('ready');
        }
      }
    } catch {
      if (mounted.current) setStatus('error');
    } finally {
      inflight.current = false;
      if (mounted.current) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    const kickoff = Promise.resolve().then(() => load(false));
    return () => {
      mounted.current = false;
      void kickoff;
    };
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  return { catalog, status, usingFixtures: !EXPLORE_API_ENABLED, refreshing, refresh };
}
