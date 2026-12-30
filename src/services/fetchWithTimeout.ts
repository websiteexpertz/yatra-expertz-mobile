/**
 * fetch() wrapper with a default timeout.
 *
 * React Native's fetch has no built-in timeout — a hung connection can
 * leave a screen loading forever. This mirrors apiClient's behaviour:
 * abort after `timeoutMs`, while still honouring a caller-provided
 * AbortSignal (caller aborts propagate unchanged; only timeouts are
 * converted into a readable error).
 */

const DEFAULT_TIMEOUT_MS = 20000;

export async function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const upstream = init.signal ?? null;
  const onAbort = () => controller.abort();
  upstream?.addEventListener('abort', onAbort);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (err) {
    if (
      upstream?.aborted !== true &&
      err instanceof Error &&
      err.name === 'AbortError'
    ) {
      throw new Error('The request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
    upstream?.removeEventListener('abort', onAbort);
  }
}
