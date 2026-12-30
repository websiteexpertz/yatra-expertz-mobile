/* eslint-disable import/first -- jest.mock factories must precede imports */

jest.mock('@/services/sessionManager', () => ({
  getAccessToken: jest.fn(() => 'test-token'),
}));

import {
  __resetEnvironmentForTests,
  isPaymentApiEnabled,
} from '@/config/environment';
import {
  createAccommodationOrder,
  createCabOrder,
  createPendingBooking,
  getPaymentStatus,
  PaymentApiError,
  verifyAccommodationPayment,
} from '@/services/paymentApi';

const ENV_KEYS = [
  'EXPO_PUBLIC_APP_ENV',
  'EXPO_PUBLIC_API_BASE_URL',
  'EXPO_PUBLIC_AUTH_DATA_SOURCE',
  'EXPO_PUBLIC_PAYMENT_DATA_SOURCE',
  'EXPO_PUBLIC_PAYMENT_ENV',
] as const;

const saved: Record<string, string | undefined> = {};

function enablePayments() {
  process.env.EXPO_PUBLIC_APP_ENV = 'development';
  process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:3001';
  process.env.EXPO_PUBLIC_AUTH_DATA_SOURCE = 'api';
  process.env.EXPO_PUBLIC_PAYMENT_DATA_SOURCE = 'api';
  process.env.EXPO_PUBLIC_PAYMENT_ENV = 'sandbox';
  __resetEnvironmentForTests();
}

beforeEach(() => {
  for (const k of ENV_KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
  __resetEnvironmentForTests();
  globalThis.fetch = jest.fn();
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  __resetEnvironmentForTests();
  jest.restoreAllMocks();
});

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response);
}

describe('payment environment gate', () => {
  it('is disabled by default', () => {
    expect(isPaymentApiEnabled()).toBe(false);
  });

  it('requires BOTH api source and sandbox env', () => {
    process.env.EXPO_PUBLIC_APP_ENV = 'development';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:3001';
    process.env.EXPO_PUBLIC_AUTH_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_PAYMENT_DATA_SOURCE = 'api';
    // payment env unset → still disabled
    __resetEnvironmentForTests();
    expect(isPaymentApiEnabled()).toBe(false);

    process.env.EXPO_PUBLIC_PAYMENT_ENV = 'production';
    __resetEnvironmentForTests();
    expect(isPaymentApiEnabled()).toBe(false);
  });

  it('enables only with api + sandbox', () => {
    enablePayments();
    expect(isPaymentApiEnabled()).toBe(true);
  });

  it('production payments require the production app environment AND a production origin', () => {
    process.env.EXPO_PUBLIC_APP_ENV = 'production';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.yatraexpertz.com';
    process.env.EXPO_PUBLIC_AUTH_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_PAYMENT_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_PAYMENT_ENV = 'production';
    __resetEnvironmentForTests();
    expect(isPaymentApiEnabled()).toBe(true);
  });

  it('production payment env is ignored outside production builds', () => {
    process.env.EXPO_PUBLIC_APP_ENV = 'development';
    process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:3001';
    process.env.EXPO_PUBLIC_AUTH_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_PAYMENT_DATA_SOURCE = 'api';
    process.env.EXPO_PUBLIC_PAYMENT_ENV = 'production';
    __resetEnvironmentForTests();
    expect(isPaymentApiEnabled()).toBe(false);
  });
});

describe('paymentApi gating', () => {
  it('refuses every call when payments are disabled', async () => {
    await expect(createAccommodationOrder('b1')).rejects.toMatchObject({ code: 'PAYMENTS_UNAVAILABLE' });
    await expect(createCabOrder('b1')).rejects.toMatchObject({ code: 'PAYMENTS_UNAVAILABLE' });
    await expect(getPaymentStatus('cab', 'b1')).rejects.toMatchObject({ code: 'PAYMENTS_UNAVAILABLE' });
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});

describe('paymentApi requests', () => {
  beforeEach(() => enablePayments());

  it('creates a pending booking with the review token header and never an amount', async () => {
    (globalThis.fetch as jest.Mock).mockReturnValueOnce(
      jsonResponse({ _id: '64a0000000000000000000b1', bookingStatus: 'pending', paymentStatus: 'pending' }, 201),
    );
    const booking = await createPendingBooking({
      reviewToken: 'r'.repeat(40),
      guestDetails: { name: 'Test User', email: 't@t.local', phone: '9999999999', specialRequests: '' },
      paymentOption: 'full',
      acceptedTerms: true,
      acceptedPolicyVersion: 'v1',
    });
    expect(booking._id).toBe('64a0000000000000000000b1');
    const [url, init] = (globalThis.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('http://localhost:3001/api/bookings');
    expect(init.headers['X-Booking-Review-Token']).toBe('r'.repeat(40));
    const body = JSON.parse(init.body);
    expect(body.acceptedTerms).toBe(true);
    expect(body.paymentOption).toBe('full');
    expect(body.amount).toBeUndefined();
    expect(body.totalPrice).toBeUndefined();
  });

  it('creates an accommodation order and normalizes the response', async () => {
    (globalThis.fetch as jest.Mock).mockReturnValueOnce(
      jsonResponse({
        success: true,
        bookingId: 'b1',
        orderId: 'YE_b1_A1',
        paymentSessionId: 'sess_1',
        amount: 6720,
        currency: 'INR',
        environment: 'sandbox',
        simulation: true,
      }),
    );
    const order = await createAccommodationOrder('b1');
    expect(order.orderId).toBe('YE_b1_A1');
    expect(order.amount).toBe(6720);
    expect(order.simulation).toBe(true);
    const [url, init] = (globalThis.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('http://localhost:3001/api/payments/cashfree');
    expect(JSON.parse(init.body)).toEqual({ bookingId: 'b1' });
  });

  it('creates a cab order against the cab route', async () => {
    (globalThis.fetch as jest.Mock).mockReturnValueOnce(
      jsonResponse({ orderId: 'CAB_b2_A1', paymentSessionId: 's', amount: 1500, currency: 'INR', simulation: false }),
    );
    const order = await createCabOrder('b2');
    expect(order.orderId).toBe('CAB_b2_A1');
    const [url] = (globalThis.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('http://localhost:3001/api/payments/cashfree/cab');
  });

  it('verify sends only bookingId (+optional simulatedResult), never status/amount', async () => {
    (globalThis.fetch as jest.Mock).mockReturnValueOnce(jsonResponse({ status: 'PAID', bookingReference: 'BK1' }));
    const res = await verifyAccommodationPayment('b1', { simulatedResult: 'paid' });
    expect(res.status).toBe('PAID');
    const [, init] = (globalThis.fetch as jest.Mock).mock.calls[0];
    const body = JSON.parse(init.body);
    expect(body).toEqual({ bookingId: 'b1', simulatedResult: 'paid' });
    expect(body.amount).toBeUndefined();
    expect(body.status).toBeUndefined();
  });

  it('maps backend error codes into PaymentApiError', async () => {
    (globalThis.fetch as jest.Mock).mockReturnValueOnce(
      jsonResponse({ error: 'This booking is no longer awaiting payment.', code: 'BOOKING_NOT_PAYABLE' }, 409),
    );
    await expect(createAccommodationOrder('b1')).rejects.toMatchObject({
      name: 'PaymentApiError',
      status: 409,
      code: 'BOOKING_NOT_PAYABLE',
    });
    expect(PaymentApiError).toBeDefined();
  });

  it('queries owner-scoped payment status with type + bookingId', async () => {
    (globalThis.fetch as jest.Mock).mockReturnValueOnce(
      jsonResponse({
        type: 'cab', bookingId: 'b2',
        payment: { state: 'pending_verification', orderId: 'CAB_b2_A1', orderAmount: 1500, amount: 1500, currency: 'INR', paymentStatus: 'pending', bookingStatus: 'pending', paidAt: null, paymentId: null, paymentMethod: null, paymentExpiresAt: null, inventoryConflict: false, attempt: null, environment: 'sandbox', simulation: true },
        booking: {},
      }),
    );
    const s = await getPaymentStatus('cab', 'b2');
    expect(s.payment.state).toBe('pending_verification');
    const [url] = (globalThis.fetch as jest.Mock).mock.calls[0];
    expect(url).toContain('/api/user/payments/status?type=cab&bookingId=b2');
  });
});
