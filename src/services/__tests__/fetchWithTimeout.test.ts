import { fetchWithTimeout } from '@/services/fetchWithTimeout';

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('fetchWithTimeout', () => {
  it('returns the response on success', async () => {
    const spy = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 200 }));
    const res = await fetchWithTimeout('https://api.test/x');
    expect(res.status).toBe(200);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('aborts and throws a readable error when the timeout elapses', async () => {
    jest.useFakeTimers();
    jest.spyOn(globalThis, 'fetch').mockImplementation(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('Aborted');
            err.name = 'AbortError';
            reject(err);
          });
        })
    );
    const promise = fetchWithTimeout('https://api.test/x', {}, 50);
    const assertion = expect(promise).rejects.toThrow('timed out');
    jest.advanceTimersByTime(60);
    await assertion;
  });

  it('propagates a caller abort unchanged (no timeout error)', async () => {
    const caller = new AbortController();
    jest.spyOn(globalThis, 'fetch').mockImplementation(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('Aborted');
            err.name = 'AbortError';
            reject(err);
          });
        })
    );
    const promise = fetchWithTimeout('https://api.test/x', { signal: caller.signal }, 5000);
    const assertion = expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    caller.abort();
    await assertion;
  });
});
