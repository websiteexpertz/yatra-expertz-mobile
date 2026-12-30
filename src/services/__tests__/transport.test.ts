import {
  formatDuration,
  formatINR,
  isFutureOrToday,
  isValidDateKey,
  newClientRequestId,
  todayISO,
  validateEnquiryContact,
} from '@/utils/transportForm';
import { TRANSPORT_CAPABILITIES, TRANSPORT_KINDS, transportCapability } from '@/constants/transportCapabilities';
import { safeRedirectPath } from '@/utils/safeRedirect';
import { getEnvironment, __resetEnvironmentForTests } from '@/config/environment';

describe('transportForm helpers', () => {
  it('validates YYYY-MM-DD date keys', () => {
    expect(isValidDateKey('2027-02-01')).toBe(true);
    expect(isValidDateKey('2027-2-1')).toBe(false);
    expect(isValidDateKey('not-a-date')).toBe(false);
    expect(isValidDateKey('2027-13-40')).toBe(false);
  });

  it('requires today-or-later dates', () => {
    expect(isFutureOrToday(todayISO())).toBe(true);
    expect(isFutureOrToday('2000-01-01')).toBe(false);
    expect(isFutureOrToday('')).toBe(false);
  });

  it('validates enquiry contact fields', () => {
    expect(validateEnquiryContact({ fullName: '', email: 'a@b.co', mobile: '+919000000000' })).toMatch(/name/i);
    expect(validateEnquiryContact({ fullName: 'A', email: 'bad', mobile: '+919000000000' })).toMatch(/email/i);
    expect(validateEnquiryContact({ fullName: 'A', email: 'a@b.co', mobile: '12' })).toMatch(/mobile/i);
    expect(validateEnquiryContact({ fullName: 'A', email: 'a@b.co', mobile: '+91 90000 00000' })).toBeNull();
  });

  it('generates backend-compatible idempotency keys', () => {
    const key = newClientRequestId('p9-flight');
    expect(key).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    expect(newClientRequestId('p9-flight')).not.toBe(key);
  });

  it('formats INR and durations without inventing values', () => {
    expect(formatINR(4241)).toBe('₹4,241');
    expect(formatINR(0)).toBe('—');
    expect(formatINR(-5)).toBe('—');
    expect(formatDuration(147)).toBe('2h 27m');
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(0)).toBe('—');
  });
});

describe('transport capability registry', () => {
  it('covers exactly the four transport kinds', () => {
    expect([...TRANSPORT_KINDS].sort()).toEqual(['bus', 'cab', 'flight', 'train']);
    for (const kind of TRANSPORT_KINDS) {
      expect(TRANSPORT_CAPABILITIES[kind].kind).toBe(kind);
    }
  });

  it('keeps honest capability boundaries', () => {
    // Flights/buses: enquiry only — no fare estimate, no ticketing.
    expect(TRANSPORT_CAPABILITIES.flight.mode).toBe('enquiry');
    expect(TRANSPORT_CAPABILITIES.bus.mode).toBe('enquiry');
    expect(TRANSPORT_CAPABILITIES.flight.fareEstimate).toBe(false);
    expect(TRANSPORT_CAPABILITIES.bus.fareEstimate).toBe(false);
    // Cabs: booking REQUEST with estimate — still unpaid/pending.
    expect(TRANSPORT_CAPABILITIES.cab.mode).toBe('booking-request');
    expect(TRANSPORT_CAPABILITIES.cab.fareEstimate).toBe(true);
    expect(TRANSPORT_CAPABILITIES.cab.createsRecord).toBe(true);
    // Trains: information only — no record, no tracking.
    expect(TRANSPORT_CAPABILITIES.train.mode).toBe('information');
    expect(TRANSPORT_CAPABILITIES.train.createsRecord).toBe(false);
    // Global honesty invariants.
    for (const kind of TRANSPORT_KINDS) {
      const cap = TRANSPORT_CAPABILITIES[kind];
      expect(cap.liveTracking).toBe(false);
      expect(cap.paymentCollected).toBe(false);
    }
  });

  it('returns null for unknown kinds', () => {
    expect(transportCapability('cruise')).toBeNull();
    expect(transportCapability(undefined)).toBeNull();
    expect(transportCapability('flight')?.title).toBe('Flights');
  });
});

describe('safeRedirect transport paths', () => {
  it('allows transport module routes', () => {
    expect(safeRedirectPath('/flights')).toBe('/flights');
    expect(safeRedirectPath('/buses')).toBe('/buses');
    expect(safeRedirectPath('/cabs')).toBe('/cabs');
    expect(safeRedirectPath('/trains')).toBe('/trains');
    expect(safeRedirectPath('/cabs/vehicle-1')).toBe('/cabs/vehicle-1');
  });

  it('still rejects external and unknown paths', () => {
    expect(safeRedirectPath('https://evil.example')).toBe('/');
    expect(safeRedirectPath('//evil.example')).toBe('/');
    expect(safeRedirectPath('/payments')).toBe('/');
    expect(safeRedirectPath('/service/flights')).toBe('/service/flights');
  });
});

describe('transport data-source gate', () => {
  const KEYS = [
    'EXPO_PUBLIC_APP_ENV',
    'EXPO_PUBLIC_TRANSPORT_DATA_SOURCE',
    'EXPO_PUBLIC_ACCOMMODATION_DATA_SOURCE',
    'EXPO_PUBLIC_AUTH_DATA_SOURCE',
    'EXPO_PUBLIC_DATA_SOURCE',
    'EXPO_PUBLIC_AUTH_MOCK',
    'EXPO_PUBLIC_API_BASE_URL',
  ] as const;
  const saved: Record<string, string | undefined> = {};
  beforeEach(() => {
    for (const k of KEYS) saved[k] = process.env[k];
    __resetEnvironmentForTests();
  });
  afterEach(() => {
    for (const k of KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    __resetEnvironmentForTests();
  });

  function setEnv(vars: Record<string, string>) {
    for (const k of KEYS) delete process.env[k];
    for (const [k, v] of Object.entries(vars)) process.env[k] = v;
    __resetEnvironmentForTests();
  }

  it('is disabled without the explicit api flag', () => {
    setEnv({
      EXPO_PUBLIC_APP_ENV: 'development',
      EXPO_PUBLIC_TRANSPORT_DATA_SOURCE: 'fixtures',
      EXPO_PUBLIC_API_BASE_URL: 'https://192.168.29.75:3443',
    });
    expect(getEnvironment().transportDataSource).toBe('fixtures');
  });

  it('is enabled only with api flag + approved origin', () => {
    setEnv({
      EXPO_PUBLIC_APP_ENV: 'development',
      EXPO_PUBLIC_TRANSPORT_DATA_SOURCE: 'api',
      EXPO_PUBLIC_API_BASE_URL: 'https://192.168.29.75:3443',
    });
    const env = getEnvironment();
    expect(env.transportDataSource).toBe('api');
    expect(env.apiBaseUrl).toBe('https://192.168.29.75:3443');
  });

  it('fails closed on a non-allowlisted origin', () => {
    setEnv({
      EXPO_PUBLIC_APP_ENV: 'development',
      EXPO_PUBLIC_TRANSPORT_DATA_SOURCE: 'api',
      EXPO_PUBLIC_API_BASE_URL: 'https://evil.example.com',
    });
    const env = getEnvironment();
    expect(env.transportDataSource).toBe('fixtures');
    expect(env.apiRejectionReason).toContain('allowlist');
  });
});
