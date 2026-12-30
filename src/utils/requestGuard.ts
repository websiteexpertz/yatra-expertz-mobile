/**
 * Guard against overlapping requests and stale async responses.
 *
 * Each `begin()` aborts the previous request and issues a new session;
 * `session.stale()` tells a late response it belongs to a superseded load
 * (aborted signal or newer generation) so it can be discarded. `invalidate()`
 * is called on unmount / account switch to kill everything in flight.
 */
export type RequestSession = {
  signal: AbortSignal;
  generation: number;
  stale: () => boolean;
};

export type RequestGuard = {
  begin: () => RequestSession;
  invalidate: () => void;
};

export function createRequestGuard(): RequestGuard {
  let controller: AbortController | null = null;
  let generation = 0;

  return {
    begin() {
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      const gen = ++generation;
      return {
        signal,
        generation: gen,
        stale: () => signal.aborted || gen !== generation,
      };
    },
    invalidate() {
      generation += 1;
      controller?.abort();
      controller = null;
    },
  };
}
