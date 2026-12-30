import {
  __resetEnvironmentForTests,
  getEnvironment,
  getApiBaseUrl,
  isApiEnabled,
} from '@/config/environment';

const ENV_KEYS = [
  'EXPO_PUBLIC_APP_ENV',
  'EXPO_PUBLIC_DATA_SOURCE',
  'EXPO_PUBLIC_AUTH_DATA_SOURCE',
  'EXPO_PUBLIC_API_BASE_URL',
  'EXPO_PUBLIC_AUTH_MOCK',
] as const;

const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const k of ENV_KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
  __resetEnvironmentForTests();
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  __resetEnvironmentForTests();
});

describe('environment configuration', () => {
  it('defaults to fixtures with no API access', () => {
    const env = getEnvironment();
    expect(env.dataSource).toBe('fixtures');
    expect(env.apiBaseUrl).toBeNull();
    expect(isApiEnabled()).toBe(false);
    expect(getApiBaseUrl()).toBe('');
  });

  it('does NOT activate the API from a bare base URL', () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:3000';
    __resetEnvironmentForTests();
    expect(isApiEnabled()).toBe(false);
  });

  it('enables API mode for an approved local backend', () => {
    process.env.EXPO_PUBLIC_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:3000';
    __resetEnvironmentForTests();
    const env = getEnvironment();
    expect(env.apiBaseUrl).toBe('http://localhost:3000');
    expect(env.apiRejectionReason).toBeNull();
    expect(isApiEnabled()).toBe(true);
  });

  it('rejects the official production origin', () => {
    process.env.EXPO_PUBLIC_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_APP_ENV = 'staging';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://www.yatraexpertz.com';
    __resetEnvironmentForTests();
    const env = getEnvironment();
    expect(env.apiBaseUrl).toBeNull();
    expect(env.apiRejectionReason).toMatch(/Production origin/);
    expect(isApiEnabled()).toBe(false);
  });

  it('rejects non-production origins in the production app environment', () => {
    process.env.EXPO_PUBLIC_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_APP_ENV = 'production';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:3000';
    __resetEnvironmentForTests();
    const env = getEnvironment();
    expect(env.apiBaseUrl).toBeNull();
    expect(env.apiRejectionReason).toMatch(/approved production API origins/);
  });

  it('accepts an approved production origin only in the production app environment', () => {
    process.env.EXPO_PUBLIC_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_APP_ENV = 'production';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.yatraexpertz.com';
    __resetEnvironmentForTests();
    const env = getEnvironment();
    expect(env.apiBaseUrl).toBe('https://api.yatraexpertz.com');
    expect(env.apiRejectionReason).toBeNull();
    expect(isApiEnabled()).toBe(true);
  });

  it('rejects non-allowlisted remote origins', () => {
    process.env.EXPO_PUBLIC_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://evil.example.com';
    __resetEnvironmentForTests();
    const env = getEnvironment();
    expect(env.apiBaseUrl).toBeNull();
    expect(env.apiRejectionReason).toMatch(/allowlist/);
  });

  it('rejects plain-HTTP remote endpoints even if allowlisted later', () => {
    process.env.EXPO_PUBLIC_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://staging.example.com';
    __resetEnvironmentForTests();
    // Not in allowlist → rejected for allowlist reason first.
    expect(getEnvironment().apiBaseUrl).toBeNull();
  });

  it('rejects malformed URLs', () => {
    process.env.EXPO_PUBLIC_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'not a url';
    __resetEnvironmentForTests();
    expect(getEnvironment().apiBaseUrl).toBeNull();
    expect(getEnvironment().apiRejectionReason).toMatch(/valid URL/);
  });

  it('requires explicit opt-in for mock auth', () => {
    expect(getEnvironment().authMockEnabled).toBe(false);
    process.env.EXPO_PUBLIC_AUTH_MOCK = '1';
    __resetEnvironmentForTests();
    // __DEV__ is true under jest; flag alone enables mock in dev builds.
    expect(getEnvironment().authMockEnabled).toBe(true);
  });
});

describe('independent auth data source (7B.7)', () => {
  it('catalog fixtures + auth api uses the validated origin', () => {
    process.env.EXPO_PUBLIC_DATA_SOURCE = 'fixtures';
    process.env.EXPO_PUBLIC_AUTH_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://192.168.29.75:3443';
    __resetEnvironmentForTests();
    const env = getEnvironment();
    expect(env.dataSource).toBe('fixtures');
    expect(env.authDataSource).toBe('api');
    expect(env.apiBaseUrl).toBe('https://192.168.29.75:3443');
    expect(isApiEnabled()).toBe(false); // catalog stays on fixtures
  });

  it('accepts the approved LAN hostname gateway origin', () => {
    process.env.EXPO_PUBLIC_AUTH_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://Deepanshs-MacBook-Air.local:3443';
    __resetEnvironmentForTests();
    expect(getEnvironment().authDataSource).toBe('api');
  });

  it('auth api with a rejected origin is unavailable — never mock', () => {
    process.env.EXPO_PUBLIC_AUTH_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_AUTH_MOCK = '1';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://evil.example.com';
    __resetEnvironmentForTests();
    const env = getEnvironment();
    expect(env.authDataSource).toBe('unavailable');
    expect(env.authMockEnabled).toBe(true); // flag allowed, but unused
  });

  it('explicit mock source stays mock even when catalog uses api', () => {
    process.env.EXPO_PUBLIC_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_AUTH_DATA_SOURCE = 'mock';
    process.env.EXPO_PUBLIC_AUTH_MOCK = '1';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:3000';
    __resetEnvironmentForTests();
    const env = getEnvironment();
    expect(env.dataSource).toBe('api');
    expect(env.authDataSource).toBe('mock');
    expect(isApiEnabled()).toBe(true);
  });

  it('legacy behaviour: DATA_SOURCE=api implies api auth when unset', () => {
    process.env.EXPO_PUBLIC_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:3000';
    __resetEnvironmentForTests();
    expect(getEnvironment().authDataSource).toBe('api');
  });

  it('AUTH_MOCK=1 with fixtures stays mock (no api requested)', () => {
    process.env.EXPO_PUBLIC_DATA_SOURCE = 'fixtures';
    process.env.EXPO_PUBLIC_AUTH_MOCK = '1';
    __resetEnvironmentForTests();
    expect(getEnvironment().authDataSource).toBe('mock');
  });

  it('production origin rejected for auth api too', () => {
    process.env.EXPO_PUBLIC_AUTH_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://www.yatraexpertz.com';
    __resetEnvironmentForTests();
    expect(getEnvironment().authDataSource).toBe('unavailable');
  });
});
