/* eslint-disable import/first -- jest.mock factories must precede imports */

jest.mock('@/services/apiClient', () => {
  const actual = jest.requireActual<typeof import('@/services/apiClient')>('@/services/apiClient');
  return { ...actual, apiRequest: jest.fn() };
});
jest.mock('@/services/tokenStorage', () => ({
  saveRefreshToken: jest.fn().mockResolvedValue(undefined),
  saveSessionMeta: jest.fn().mockResolvedValue(undefined),
  readRefreshToken: jest.fn(),
  clearRefreshToken: jest.fn(),
}));

import { apiRequest, ApiRequestError } from '@/services/apiClient';
import {
  __resetEnvironmentForTests,
} from '@/config/environment';
import { fetchProfile, login, logout, refreshTokens, resetPassword, sendOtp, signup, verifyOtp } from '@/services/authApi';
import { saveRefreshToken } from '@/services/tokenStorage';
import { AuthError } from '@/types/auth';

const mockRequest = apiRequest as jest.Mock;
const mockSaveRefresh = saveRefreshToken as jest.Mock;

const ENV_KEYS = [
  'EXPO_PUBLIC_APP_ENV',
  'EXPO_PUBLIC_DATA_SOURCE',
  'EXPO_PUBLIC_AUTH_DATA_SOURCE',
  'EXPO_PUBLIC_API_BASE_URL',
] as const;
const savedEnv: Record<string, string | undefined> = {};

function enableApi() {
  process.env.EXPO_PUBLIC_DATA_SOURCE = 'api';
  process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:3000';
  __resetEnvironmentForTests();
}

function disableApi() {
  delete process.env.EXPO_PUBLIC_DATA_SOURCE;
  delete process.env.EXPO_PUBLIC_API_BASE_URL;
  __resetEnvironmentForTests();
}

beforeEach(() => {
  jest.clearAllMocks();
  for (const k of ENV_KEYS) {
    savedEnv[k] = process.env[k];
  }
  enableApi();
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
  __resetEnvironmentForTests();
});

const okLogin = {
  ok: true,
  status: 200,
  data: {
    accessToken: 'at-1',
    refreshToken: 'rt-1',
    expiresIn: 900,
    user: { id: 'u1', email: 't@x.com', name: 'Test' },
  },
};

describe('login', () => {
  it('posts credentials with role + device metadata and persists the refresh token', async () => {
    mockRequest.mockResolvedValue(okLogin);
    const res = await login({ email: 't@x.com', password: 'pw' });
    expect(res.user.id).toBe('u1');
    expect(res.tokens.accessToken).toBe('at-1');
    expect(mockRequest).toHaveBeenCalledWith(
      '/api/user/login',
      expect.objectContaining({
        method: 'POST',
        body: expect.objectContaining({ email: 't@x.com', role: 'user' }),
      })
    );
    expect(mockSaveRefresh).toHaveBeenCalledWith('rt-1');
  });

  it('rejects malformed token responses', async () => {
    mockRequest.mockResolvedValue({ ok: true, status: 200, data: { user: { id: 'u1' } } });
    await expect(login({ email: 't@x.com', password: 'pw' })).rejects.toMatchObject({
      code: 'server_error',
    });
  });

  it('maps 401 invalid-password responses to invalid_credentials', async () => {
    mockRequest.mockRejectedValue(new ApiRequestError(401, 'Invalid email or password', { code: 'UNAUTHORIZED' }));
    await expect(login({ email: 't@x.com', password: 'bad' })).rejects.toMatchObject({
      code: 'invalid_credentials',
    });
  });

  it('maps 429 to rate_limited with retry hint', async () => {
    mockRequest.mockRejectedValue(new ApiRequestError(429, 'Too many attempts', null, 300));
    await expect(login({ email: 't@x.com', password: 'x' })).rejects.toMatchObject({
      code: 'rate_limited',
      retryAfterSeconds: 300,
    });
  });

  it('maps REFRESH_IN_PROGRESS to rate_limited', async () => {
    mockRequest.mockRejectedValue(new ApiRequestError(409, 'refresh in progress', { code: 'REFRESH_IN_PROGRESS' }));
    await expect(refreshTokens('rt')).rejects.toMatchObject({ code: 'rate_limited' });
  });

  it('maps TOKEN_REPLAY_DETECTED to session_expired', async () => {
    mockRequest.mockRejectedValue(new ApiRequestError(401, 'replay', { code: 'TOKEN_REPLAY_DETECTED' }));
    await expect(refreshTokens('rt')).rejects.toMatchObject({ code: 'session_expired' });
  });

  it('maps 5xx to server_error without leaking internals', async () => {
    mockRequest.mockRejectedValue(new ApiRequestError(500, 'MongoError: connection refused at host'));
    try {
      await login({ email: 't@x.com', password: 'x' });
      fail('should throw');
    } catch (err) {
      expect(err).toBeInstanceOf(AuthError);
      expect((err as AuthError).code).toBe('server_error');
      expect((err as AuthError).message).not.toMatch(/MongoError/);
    }
  });

  it('maps network failures to network_error', async () => {
    mockRequest.mockRejectedValue(new TypeError('Network request failed'));
    await expect(login({ email: 't@x.com', password: 'x' })).rejects.toMatchObject({
      code: 'network_error',
    });
  });
});

describe('verification grants (7B.7)', () => {
  it('verifyOtp returns the possession grant credential', async () => {
    mockRequest.mockResolvedValue({
      ok: true,
      status: 200,
      data: { success: true, verificationGrant: 'grant-abc', grantExpiresIn: 600 },
    });
    const res = await verifyOtp('t@x.com', '123456', 'signup');
    expect(res.verificationGrant).toBe('grant-abc');
    expect(mockRequest).toHaveBeenCalledWith(
      '/api/auth/verify-otp',
      expect.objectContaining({ method: 'POST', body: { email: 't@x.com', otp: '123456', purpose: 'signup' } })
    );
  });

  it('verifyOtp rejects a response without a grant', async () => {
    mockRequest.mockResolvedValue({ ok: true, status: 200, data: { verified: true } });
    await expect(verifyOtp('t@x.com', '123456', 'signup')).rejects.toMatchObject({
      code: 'server_error',
    });
  });

  it('signup sends the verificationGrant and returns tokens', async () => {
    mockRequest.mockResolvedValue(okLogin);
    const res = await signup({ name: 'N', email: 't@x.com', password: 'Abcdef1x', verificationGrant: 'grant-abc' });
    expect(res.user.id).toBe('u1');
    expect(mockRequest).toHaveBeenCalledWith(
      '/api/auth/signup',
      expect.objectContaining({
        method: 'POST',
        body: expect.objectContaining({ verificationGrant: 'grant-abc', email: 't@x.com' }),
      })
    );
    expect(mockSaveRefresh).toHaveBeenCalledWith('rt-1');
  });

  it('signup refuses to call the API without a grant', async () => {
    await expect(signup({ name: 'N', email: 't@x.com', password: 'Abcdef1x' })).rejects.toMatchObject({
      code: 'invalid_input',
    });
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('resetPassword sends the verificationGrant', async () => {
    mockRequest.mockResolvedValue({ ok: true, status: 200, data: { success: true } });
    await resetPassword('t@x.com', 'NewPass1x', 'grant-xyz');
    expect(mockRequest).toHaveBeenCalledWith(
      '/api/auth/reset-password',
      expect.objectContaining({
        method: 'POST',
        body: expect.objectContaining({ verificationGrant: 'grant-xyz', accountType: 'user' }),
      })
    );
  });

  it('resetPassword refuses to call the API without a grant', async () => {
    await expect(resetPassword('t@x.com', 'NewPass1x', '')).rejects.toMatchObject({
      code: 'invalid_input',
    });
    expect(mockRequest).not.toHaveBeenCalled();
  });
});

describe('fetchProfile', () => {
  it('maps the /api/user/profile contract to a TravellerUser', async () => {
    mockRequest.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        user: { id: 'u9', email: 'p@x.com', mobile: '9999999999', isActive: true, role: 'user' },
        profile: { name: 'Profile Name' },
      },
    });
    const u = await fetchProfile('at-1');
    expect(u).toMatchObject({ id: 'u9', email: 'p@x.com', name: 'Profile Name', mobile: '9999999999' });
    expect(mockRequest).toHaveBeenCalledWith('/api/user/profile', expect.objectContaining({ token: 'at-1' }));
  });

  it('rejects malformed profile responses', async () => {
    mockRequest.mockResolvedValue({ ok: true, status: 200, data: {} });
    await expect(fetchProfile('at-1')).rejects.toMatchObject({ code: 'server_error' });
  });
});

describe('auth gating', () => {
  it('refuses auth calls when the API is not enabled', async () => {
    disableApi();
    await expect(login({ email: 'a@b.com', password: 'x' })).rejects.toMatchObject({
      code: 'auth_not_configured',
    });
    await expect(signup({ name: 'N', email: 'a@b.com', password: 'Abcdef1x' })).rejects.toMatchObject({
      code: 'auth_not_configured',
    });
    await expect(sendOtp('a@b.com', 'signup')).rejects.toMatchObject({ code: 'auth_not_configured' });
    expect(mockRequest).not.toHaveBeenCalled();
  });
});

describe('logout', () => {
  it('reports local-only when no API or access token', async () => {
    disableApi();
    await expect(logout('at', 'rt')).resolves.toBe('local-only');
    enableApi();
    await expect(logout(null, 'rt')).resolves.toBe('local-only');
  });

  it('reports revoked on success and local-only on failure', async () => {
    mockRequest.mockResolvedValue({ ok: true, status: 200, data: {} });
    await expect(logout('at', 'rt')).resolves.toBe('revoked');
    expect(mockRequest).toHaveBeenCalledWith(
      '/api/user/logout',
      expect.objectContaining({ method: 'POST', token: 'at' })
    );
    mockRequest.mockRejectedValue(new ApiRequestError(500, 'down'));
    await expect(logout('at', 'rt')).resolves.toBe('local-only');
  });
});
