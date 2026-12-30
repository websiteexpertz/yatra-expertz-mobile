import { useCallback, useEffect, useRef, useState } from 'react';

import { SUPPORT_PAGE_SIZE } from '@/constants/support';
import { fetchSupportTickets } from '@/services/supportApi';
import type { SupportTicketSummary } from '@/types/support';
import { createRequestGuard } from '@/utils/requestGuard';

export type SupportListState = {
  tickets: SupportTicketSummary[];
  loading: boolean;
  refreshing: boolean;
  loadingMore: boolean;
  error: boolean;
  /** Server-reported total; null when unknown. */
  total: number | null;
  hasMore: boolean;
};

const EMPTY: SupportListState = {
  tickets: [],
  loading: false,
  refreshing: false,
  loadingMore: false,
  error: false,
  total: null,
  hasMore: false,
};

function mergeUniqueById(existing: SupportTicketSummary[], incoming: SupportTicketSummary[]): SupportTicketSummary[] {
  if (incoming.length === 0) return existing;
  const seen = new Set(existing.map((t) => t.id));
  const fresh = incoming.filter((t) => !seen.has(t.id));
  return fresh.length ? [...existing, ...fresh] : existing;
}

/**
 * Paginated, guarded loader for the traveller's support requests.
 * Mount with key={user.id} so account switches remount and reset state;
 * unmount aborts in-flight requests.
 */
export function useSupportTickets(opts: { status?: string; search?: string; enabled: boolean }) {
  const [state, setState] = useState<SupportListState>(EMPTY);
  const [guard] = useState(() => createRequestGuard());
  const pageRef = useRef(1);
  const hasMoreRef = useRef(false);
  const busyRef = useRef(false);
  const { enabled, status, search } = opts;

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'more' = 'initial') => {
      if (!enabled) {
        setState({ ...EMPTY });
        return;
      }
      const session = guard.begin();
      const stale = session.stale;

      if (mode === 'more') {
        if (!hasMoreRef.current || busyRef.current) return;
        busyRef.current = true;
        setState((s) => ({ ...s, loadingMore: true }));
      } else if (mode === 'refresh') {
        setState((s) => ({ ...s, refreshing: true }));
      } else {
        setState((s) => ({ ...s, loading: true, error: false }));
      }

      try {
        const page = mode === 'more' ? pageRef.current + 1 : 1;
        const result = await fetchSupportTickets(
          { page, pageSize: SUPPORT_PAGE_SIZE, status, search },
          session.signal
        );
        if (stale()) return;
        busyRef.current = false;
        pageRef.current = result.page;
        hasMoreRef.current = result.hasMore;
        setState((s) => ({
          tickets: mode === 'more' ? mergeUniqueById(s.tickets, result.tickets) : result.tickets,
          loading: false,
          refreshing: false,
          loadingMore: false,
          error: false,
          total: result.total,
          hasMore: result.hasMore,
        }));
      } catch {
        if (stale()) return;
        busyRef.current = false;
        setState((s) => ({
          ...s,
          loading: false,
          refreshing: false,
          loadingMore: false,
          // Keep existing data on refresh/more failure; only flag initial errors.
          error: mode === 'initial' || s.tickets.length === 0,
        }));
      }
    },
    [enabled, status, search, guard]
  );

  // Initial load + reload when filters change. Deferred a microtask so the
  // synchronous setState inside load() never runs inside the effect body.
  useEffect(() => {
    pageRef.current = 1;
    hasMoreRef.current = false;
    const kickoff = Promise.resolve().then(() => load('initial'));
    void kickoff;
    return () => {
      guard.invalidate();
    };
  }, [load, guard]);

  return { state, load };
}
