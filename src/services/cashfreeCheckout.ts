import type { PaymentOrder } from '@/types/payment';

/**
 * Phase 14M — Cashfree native checkout adapter.
 *
 * Wraps react-native-cashfree-pg-sdk behind a defensive dynamic import so
 * the app keeps working in Expo Go / Jest where the native module is absent:
 * callers get PaymentSdkUnavailableError and must show the honest
 * development-build requirement — never a fake successful payment.
 *
 * Security contract:
 *  - The Cashfree environment comes from the server-issued order
 *    (sandbox in dev/staging builds, production only in production
 *    builds); CFEnvironment.PRODUCTION is never reachable by accident.
 *  - onVerify/onError are SIGNALS ONLY — the app must still call the
 *    backend verify endpoint; client callbacks are never proof of payment.
 *  - No card numbers, CVV, UPI PIN, OTPs or any payment credential is
 *    requested, stored or processed by this app — Cashfree's own checkout
 *    UI collects them.
 */

export type CheckoutSignal =
  | { type: 'verify'; orderId: string }
  | { type: 'error'; orderId: string; message: string }
  | { type: 'unavailable'; message: string };

export interface CashfreeSdkModule {
  CFPaymentGatewayService: {
    setCallback: (cb: {
      onVerify: (orderId: string) => void;
      onError: (error: unknown, orderId: string) => void;
    }) => void;
    removeCallback: () => void;
    doWebPayment: (session: unknown) => void;
  };
}

export interface CashfreeContractModule {
  CFSession: new (paymentSessionId: string, orderId: string, env: unknown) => unknown;
  CFEnvironment: { SANDBOX: unknown; PRODUCTION: unknown };
}

export class PaymentSdkUnavailableError extends Error {
  constructor(message = 'Cashfree checkout requires a development build.') {
    super(message);
    this.name = 'PaymentSdkUnavailableError';
  }
}

function loadSdk(): { sdk: CashfreeSdkModule; contract: CashfreeContractModule } {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const sdk = require('react-native-cashfree-pg-sdk') as CashfreeSdkModule;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const contract = require('cashfree-pg-api-contract') as CashfreeContractModule;
    if (!sdk?.CFPaymentGatewayService?.doWebPayment || !contract?.CFSession || !contract?.CFEnvironment) {
      throw new Error('missing exports');
    }
    return { sdk, contract };
  } catch {
    throw new PaymentSdkUnavailableError();
  }
}

/**
 * Launch the provider-managed Cashfree checkout for a server-issued order.
 * `onSignal` receives SDK lifecycle signals; the caller MUST treat them as
 * hints and run backend verification afterwards.
 * Returns a cleanup function that removes the SDK callback.
 */
export function launchCashfreeCheckout(
  order: PaymentOrder,
  onSignal: (signal: CheckoutSignal) => void,
): () => void {
  if (!order.paymentSessionId) {
    throw new PaymentSdkUnavailableError('This order has no payment session.');
  }
  const { sdk, contract } = loadSdk();

  sdk.CFPaymentGatewayService.setCallback({
    onVerify: (orderId: string) => {
      onSignal({ type: 'verify', orderId });
    },
    onError: (error: unknown, orderId: string) => {
      const message =
        error && typeof error === 'object' && 'message' in error
          ? String((error as { message?: unknown }).message)
          : 'Checkout failed';
      onSignal({ type: 'error', orderId, message });
    },
  });

  try {
    const session = new contract.CFSession(
      order.paymentSessionId,
      order.orderId,
      order.environment === 'production'
        ? contract.CFEnvironment.PRODUCTION
        : contract.CFEnvironment.SANDBOX,
    );
    sdk.CFPaymentGatewayService.doWebPayment(session);
  } catch (error) {
    sdk.CFPaymentGatewayService.removeCallback();
    if (error instanceof PaymentSdkUnavailableError) throw error;
    throw new PaymentSdkUnavailableError(
      error instanceof Error ? error.message : 'Could not start Cashfree checkout.',
    );
  }

  return () => {
    try {
      sdk.CFPaymentGatewayService.removeCallback();
    } catch {
      // Module may already be torn down.
    }
  };
}
