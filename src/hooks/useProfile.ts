import { useCallback, useEffect, useState } from 'react';

import { fetchTravellerProfile, ProfileApiError } from '@/services/profileApi';
import type { TravellerProfile } from '@/types/profile';
import { createRequestGuard } from '@/utils/requestGuard';

export type ProfileState = {
  profile: TravellerProfile | null;
  loading: boolean;
  refreshing: boolean;
  error: boolean;
  /** True when the profile API is not configured for this build. */
  unavailable: boolean;
};

/**
 * Guarded loader for the full traveller profile. Mount with
 * key={user.id} so account switches remount and reset state; unmount
 * aborts in-flight requests so a late response can never overwrite
 * another account's profile.
 */
export function useProfile(enabled: boolean) {
  const [state, setState] = useState<ProfileState>({
    profile: null,
    loading: false,
    refreshing: false,
    error: false,
    unavailable: false,
  });
  const [guard] = useState(() => createRequestGuard());

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (!enabled) {
        setState({ profile: null, loading: false, refreshing: false, error: false, unavailable: true });
        return;
      }
      const session = guard.begin();
      setState((s) => ({ ...s, loading: mode === 'initial', refreshing: mode === 'refresh', error: false, unavailable: false }));
      try {
        const profile = await fetchTravellerProfile(session.signal);
        if (session.stale()) return;
        setState({ profile, loading: false, refreshing: false, error: false, unavailable: false });
      } catch (e) {
        if (session.stale()) return;
        const unavailable = e instanceof ProfileApiError && e.status === 0;
        setState((s) => ({
          ...s,
          profile: mode === 'refresh' ? s.profile : null,
          loading: false,
          refreshing: false,
          error: !unavailable,
          unavailable,
        }));
      }
    },
    [enabled, guard]
  );

  useEffect(() => {
    const g = guard;
    const kickoff = Promise.resolve().then(() => load('initial'));
    void kickoff;
    return () => g.invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const refresh = useCallback(() => load('refresh'), [load]);
  return { ...state, refresh };
}
