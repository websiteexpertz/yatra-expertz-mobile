import {
  __resetEnvironmentForTests,
} from '@/config/environment';
import { apiRequest, ApiRequestError } from '@/services/apiClient';
import { AuthError } from '@/types/auth';

beforeEach(() => {
  process.env.EXPO_PUBLIC_DATA_SOURCE = 'api';
  process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:3000';
  __resetEnvironmentForTests();
});

afterEach(() => {
  delete process.env.EXPO_PUBLIC_DATA_SOURCE;
  delete process.env.EXPO_PUBLIC_API_BASE_URL;
  __resetEnvironmentForTests();
});

describe('apiClient path safety', () => {
  it('rejects absolute/protocol-relative paths before any fetch', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    await expect(apiRequest('https://evil.example.com/x')).rejects.toBeInstanceOf(AuthError);
    await expect(apiRequest('//evil.example.com/x')).rejects.toBeInstanceOf(AuthError);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

describe('apiClient responses', () => {
  it('throws ApiRequestError with status on non-2xx', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'nope' }), { status: 403 })
    );
    try {
      await apiRequest('/api/x');
      fail('should throw');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiRequestError);
      expect((err as ApiRequestError).status).toBe(403);
    }
    fetchSpy.mockRestore();
  });

  it('parses JSON success responses', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: 1 }), { status: 200 })
    );
    const res = await apiRequest<{ ok: number }>('/api/x');
    expect(res.data.ok).toBe(1);
    fetchSpy.mockRestore();
  });

  it('attaches the bearer token only to same-origin paths', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('{}', { status: 200 })
    );
    await apiRequest('/api/user/sessions', { token: 'at-1' });
    const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer at-1');
    expect(fetchSpy.mock.calls[0][0]).toBe('http://localhost:3000/api/user/sessions');
    fetchSpy.mockRestore();
  });
});
