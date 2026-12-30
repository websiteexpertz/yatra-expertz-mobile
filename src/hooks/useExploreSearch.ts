import { useEffect, useMemo, useState } from 'react';

import { searchExploreCatalog } from '@/constants/explore';
import { EXPLORE_API_ENABLED, searchLocations } from '@/services/exploreApi';
import type {
  ExploreCatalog,
  ExploreCity,
  ExploreDestination,
  ExploreSearchResults,
  ExploreState,
} from '@/types/explore';

export type UseExploreSearchResult = {
  /** Debounced query actually used for filtering. */
  debouncedQuery: string;
  results: ExploreSearchResults;
  resultCount: number;
  searching: boolean;
};

const DEBOUNCE_MS = 250;
const EMPTY: ExploreSearchResults = { states: [], cities: [], destinations: [] };

type RemoteResults = { query: string; results: ExploreSearchResults };

/**
 * Global Explore search.
 * - Fixture mode: filters the local catalog (case-insensitive, trimmed).
 * - Live mode: merges catalog filtering with the verified
 *   /api/locations?search= endpoint; remote hits are grouped by location
 *   type into the same result buckets. Remote results are keyed by query
 *   so stale responses are ignored without effect-time state resets.
 */
export function useExploreSearch(query: string, catalog: ExploreCatalog): UseExploreSearchResult {
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const [remote, setRemote] = useState<RemoteResults | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [query]);

  const remoteActive = EXPLORE_API_ENABLED && debouncedQuery.trim().length > 0;

  useEffect(() => {
    if (!remoteActive) return;
    const q = debouncedQuery;
    const controller = new AbortController();
    searchLocations(q, controller.signal)
      .then((locations) => {
        const mapped: ExploreSearchResults = { states: [], cities: [], destinations: [] };
        for (const loc of locations) {
          const name = loc.name ?? loc.displayName;
          if (!name) continue;
          const entry = {
            id: loc._id ?? name,
            slug: name.toLowerCase().replace(/\s+/g, '-'),
            name,
            stateName: loc.state,
            image: '',
          };
          if (loc.type === 'state') mapped.states.push(entry);
          else if (loc.type === 'city' || loc.type === 'area') mapped.cities.push(entry);
          else mapped.destinations.push(entry);
        }
        setRemote({ query: q, results: mapped });
      })
      .catch(() => {
        // Remote search is best-effort; local catalog results still apply.
      });
    return () => controller.abort();
  }, [remoteActive, debouncedQuery]);

  const remoteResults =
    remote && remote.query === debouncedQuery ? remote.results : EMPTY;
  const searching = remoteActive && remote?.query !== debouncedQuery;

  const results = useMemo(() => {
    const local = searchExploreCatalog(debouncedQuery, catalog);
    if (!remoteActive) return local;
    const merge = <T extends { name: string }>(a: T[], b: T[]): T[] => {
      const seen = new Set(a.map((x) => x.name.toLowerCase()));
      return [...a, ...b.filter((x) => !seen.has(x.name.toLowerCase()))];
    };
    return {
      states: merge(local.states, remoteResults.states as ExploreState[]),
      cities: merge(local.cities, remoteResults.cities as ExploreCity[]),
      destinations: merge(local.destinations, remoteResults.destinations as ExploreDestination[]),
    };
  }, [debouncedQuery, catalog, remoteActive, remoteResults]);

  const resultCount = results.states.length + results.cities.length + results.destinations.length;

  return { debouncedQuery, results, resultCount, searching };
}
