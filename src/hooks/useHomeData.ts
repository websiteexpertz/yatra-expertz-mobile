import { useCallback, useEffect, useRef, useState } from 'react';

import { isApiEnabled } from '@/config/environment';
import { HOME_FIXTURES } from '@/constants/home';
import { fetchDestinations, fetchOffers, fetchPackages, fetchStays } from '@/services/homeApi';
import type { HomeData } from '@/types/home';

export type HomeStatus = 'loading' | 'ready' | 'error';

export type UseHomeDataResult = {
  data: HomeData;
  status: HomeStatus;
  /** True when the payload comes from local fixtures, not the backend. */
  usingFixtures: boolean;
  refreshing: boolean;
  refresh: () => Promise<void>;
};

const EMPTY: HomeData = { banners: [], destinations: [], stays: [], packages: [], offers: [] };

const LIVE_API = isApiEnabled();

/**
 * Home data source.
 *
 * - With EXPO_PUBLIC_API_BASE_URL configured → read-only live catalog fetch.
 * - Otherwise → local development fixtures (banners/destinations are real
 *   website assets; stays/packages are generic fixtures, offers stay empty).
 * Pull-to-refresh repeats the same source honestly — it does not fake a
 * network reload when fixtures are in use.
 */
export function useHomeData(): UseHomeDataResult {
  const [data, setData] = useState<HomeData>(EMPTY);
  const [status, setStatus] = useState<HomeStatus>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const mounted = useRef(true);
  const inflight = useRef(false);

  const load = useCallback(async (isRefresh: boolean) => {
    if (inflight.current) return;
    inflight.current = true;
    if (isRefresh) setRefreshing(true);
    try {
      if (LIVE_API) {
        const [destinations, stays, packages, offers] = await Promise.all([
          fetchDestinations(8),
          fetchStays(8),
          fetchPackages(6),
          fetchOffers(4),
        ]);
        if (mounted.current) {
          setData({ ...HOME_FIXTURES, banners: HOME_FIXTURES.banners, destinations, stays, packages, offers });
          setStatus('ready');
        }
      } else {
        // Fixtures resolve immediately; tiny delay keeps skeleton visible once.
        await new Promise((r) => setTimeout(r, isRefresh ? 400 : 250));
        if (mounted.current) {
          setData(HOME_FIXTURES);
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
    // Deferred so state updates never run synchronously inside the effect body.
    const kickoff = Promise.resolve().then(() => load(false));
    return () => {
      mounted.current = false;
      void kickoff;
    };
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  return { data, status, usingFixtures: !LIVE_API, refreshing, refresh };
}
