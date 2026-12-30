import type { PaymentState } from '@/types/payment';

/** Map a normalized payment state to a user-facing label. */
export function paymentStateLabel(state: PaymentState): string {
  switch (state) {
    case 'not_initiated':
      return 'Not started';
    case 'order_created':
      return 'Order created';
    case 'processing':
      return 'Processing';
    case 'pending_verification':
      return 'Pending verification';
    case 'paid':
      return 'Paid';
    case 'failed':
      return 'Failed';
    case 'cancelled':
      return 'Cancelled';
    case 'expired':
      return 'Expired';
    case 'reconciliation_required':
      return 'Reconciliation required';
    default:
      return 'Unavailable';
  }
}

export function isTerminalPaymentState(state: PaymentState): boolean {
  return state === 'paid' || state === 'failed' || state === 'cancelled' || state === 'expired';
}

/** States where launching/re-launching checkout is safe per backend rules. */
export function canRetryPayment(state: PaymentState): boolean {
  return state === 'failed' || state === 'expired' || state === 'cancelled' || state === 'not_initiated';
}

/** States where the traveller must NOT be encouraged to pay again. */
export function isUncertainPaymentState(state: PaymentState): boolean {
  return state === 'pending_verification' || state === 'processing' || state === 'reconciliation_required';
}

export function formatINR(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount)) return '—';
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
