/* eslint-disable import/first -- jest.mock factories must precede imports */

jest.mock('@/services/authApi', () => ({
  refreshTokens: jest.fn(),
}));
jest.mock('@/services/tokenStorage', () => ({
  readRefreshToken: jest.fn(),
}));

import { refreshTokens } from '@/services/authApi';
import { readRefreshToken } from '@/services/tokenStorage';
import {
  __resetSessionManagerForTests,
  clearAccessSession,
  ensureAccessToken,
  getAccessToken,
  isAccessTokenFresh,
  setAccessSession,
} from '@/services/sessionManager';
import { AuthError, type TokenPair } from '@/types/auth';

const mockRefresh = refreshTokens as jest.Mock;
const mockRead = readRefreshToken as jest.Mock;

const pair = (access: string, refresh = 'rt-new'): TokenPair => ({
  accessToken: access,
  refreshToken: refresh,
  expiresIn: 900,
});

beforeEach(() => {
  jest.clearAllMocks();
  __resetSessionManagerForTests();
  mockRead.mockResolvedValue('rt-stored');
});

describe('ensureAccessToken', () => {
  it('returns a fresh in-memory access token without refreshing', async () => {
    setAccessSession(pair('access-1'));
    await expect(ensureAccessToken()).resolves.toBe('access-1');
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it('refreshes when no access token exists', async () => {
    mockRefresh.mockResolvedValue(pair('access-2'));
    await expect(ensureAccessToken()).resolves.toBe('access-2');
    expect(mockRefresh).toHaveBeenCalledWith('rt-stored');
    expect(getAccessToken()).toBe('access-2');
    expect(isAccessTokenFresh()).toBe(true);
  });

  it('refreshes when the token is expired or near expiry', async () => {
    setAccessSession({ accessToken: 'old', refreshToken: 'r', expiresIn: -10 });
    mockRefresh.mockResolvedValue(pair('access-3'));
    await expect(ensureAccessToken()).resolves.toBe('access-3');
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it('force=true bypasses a fresh token', async () => {
    setAccessSession(pair('access-1'));
    mockRefresh.mockResolvedValue(pair('access-4'));
    await expect(ensureAccessToken(true)).resolves.toBe('access-4');
  });

  it('single-flights concurrent refresh requests', async () => {
    let resolveRefresh!: (v: TokenPair) => void;
    mockRefresh.mockImplementation(
      () => new Promise<TokenPair>((r) => { resolveRefresh = r; })
    );
    const p1 = ensureAccessToken();
    const p2 = ensureAccessToken();
    const p3 = ensureAccessToken();
    await new Promise<void>((r) => setImmediate(() => r())); // let the refresh start
    resolveRefresh(pair('shared-access'));
    await expect(Promise.all([p1, p2, p3])).resolves.toEqual([
      'shared-access',
      'shared-access',
      'shared-access',
    ]);
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it('throws session_expired when no refresh token is stored', async () => {
    mockRead.mockResolvedValue(null);
    await expect(ensureAccessToken()).rejects.toMatchObject({ code: 'session_expired' });
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it('propagates a definitive session_expired from the server', async () => {
    mockRefresh.mockRejectedValue(new AuthError('session_expired', 'revoked'));
    await expect(ensureAccessToken()).rejects.toMatchObject({ code: 'session_expired' });
  });

  it('does not resurrect a session when logout races an in-flight refresh', async () => {
    let resolveRefresh!: (v: TokenPair) => void;
    mockRefresh.mockImplementation(
      () => new Promise<TokenPair>((r) => { resolveRefresh = r; })
    );
    const pending = ensureAccessToken();
    await new Promise<void>((r) => setImmediate(() => r())); // let the refresh start
    clearAccessSession(); // logout bumps the generation counter
    resolveRefresh(pair('late-access'));
    await expect(pending).rejects.toMatchObject({ code: 'session_expired' });
    expect(getAccessToken()).toBeNull();
  });

  it('retries once after a 409 REFRESH_IN_PROGRESS grace response', async () => {
    mockRead
      .mockResolvedValueOnce('rt-1')
      .mockResolvedValue('rt-2');
    mockRefresh
      .mockRejectedValueOnce(new AuthError('rate_limited', 'refresh in progress'))
      .mockResolvedValueOnce(pair('access-5', 'rt-3'));

    await expect(ensureAccessToken()).resolves.toBe('access-5');
    expect(mockRefresh).toHaveBeenCalledTimes(2);
    // Second attempt uses the freshest stored token.
    expect(mockRefresh).toHaveBeenLastCalledWith('rt-2');
  }, 10000);

  it('gives up after repeated 409s', async () => {
    mockRefresh.mockRejectedValue(new AuthError('rate_limited', 'busy'));
    await expect(ensureAccessToken()).rejects.toMatchObject({ code: 'rate_limited' });
    expect(mockRefresh).toHaveBeenCalledTimes(4); // initial + 3 retries
  }, 15000);
});
