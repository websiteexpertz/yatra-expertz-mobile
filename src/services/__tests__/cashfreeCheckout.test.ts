/* eslint-disable import/first -- jest.mock factories must precede imports */

const mockSetCallback = jest.fn();
const mockRemoveCallback = jest.fn();
const mockDoWebPayment = jest.fn();
const mockCFSession = jest.fn();

jest.mock('react-native-cashfree-pg-sdk', () => ({
  CFPaymentGatewayService: {
    setCallback: (...args: unknown[]) => mockSetCallback(...args),
    removeCallback: (...args: unknown[]) => mockRemoveCallback(...args),
    doWebPayment: (...args: unknown[]) => mockDoWebPayment(...args),
  },
}));

jest.mock('cashfree-pg-api-contract', () => ({
  CFSession: function CFSession(this: unknown, ...args: unknown[]) {
    mockCFSession(...args);
    return {};
  },
  CFEnvironment: { SANDBOX: 'SANDBOX', PRODUCTION: 'PRODUCTION' },
}));

import {
  launchCashfreeCheckout,
  PaymentSdkUnavailableError,
  type CheckoutSignal,
} from '@/services/cashfreeCheckout';
import type { PaymentOrder } from '@/types/payment';

const order: PaymentOrder = {
  bookingId: 'b1',
  orderId: 'YE_b1_A1',
  paymentSessionId: 'sess_123',
  amount: 6720,
  currency: 'INR',
  environment: 'sandbox',
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('launchCashfreeCheckout', () => {
  it('builds a SANDBOX CFSession and launches web payment', () => {
    const signals: CheckoutSignal[] = [];
    const cleanup = launchCashfreeCheckout(order, (s) => signals.push(s));

    expect(mockSetCallback).toHaveBeenCalledTimes(1);
    expect(mockCFSession).toHaveBeenCalledWith('sess_123', 'YE_b1_A1', 'SANDBOX');
    expect(mockDoWebPayment).toHaveBeenCalledTimes(1);
    expect(typeof cleanup).toBe('function');
    cleanup();
    expect(mockRemoveCallback).toHaveBeenCalled();
  });

  it('forwards SDK signals without treating them as payment proof', () => {
    const signals: CheckoutSignal[] = [];
    launchCashfreeCheckout(order, (s) => signals.push(s));
    const cb = mockSetCallback.mock.calls[0][0] as {
      onVerify: (orderId: string) => void;
      onError: (error: unknown, orderId: string) => void;
    };
    cb.onVerify('YE_b1_A1');
    cb.onError({ message: 'user cancelled' }, 'YE_b1_A1');
    expect(signals).toEqual([
      { type: 'verify', orderId: 'YE_b1_A1' },
      { type: 'error', orderId: 'YE_b1_A1', message: 'user cancelled' },
    ]);
  });

  it('never uses PRODUCTION environment for sandbox orders', () => {
    launchCashfreeCheckout(order, () => undefined);
    const envArg = mockCFSession.mock.calls[0][2];
    expect(envArg).toBe('SANDBOX');
    expect(envArg).not.toBe('PRODUCTION');
  });

  it('uses PRODUCTION environment only for production orders', () => {
    launchCashfreeCheckout({ ...order, environment: 'production' }, () => undefined);
    expect(mockCFSession.mock.calls[0][2]).toBe('PRODUCTION');
  });

  it('rejects orders without a payment session', () => {
    expect(() =>
      launchCashfreeCheckout({ ...order, paymentSessionId: undefined }, () => undefined),
    ).toThrow(PaymentSdkUnavailableError);
    expect(mockDoWebPayment).not.toHaveBeenCalled();
  });
});
