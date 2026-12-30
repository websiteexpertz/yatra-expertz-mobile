import {
  canRetryPayment,
  formatINR,
  isTerminalPaymentState,
  isUncertainPaymentState,
  paymentStateLabel,
} from '@/utils/paymentStatus';
import type { PaymentState } from '@/types/payment';

describe('paymentStatus utils', () => {
  it('labels every normalized state honestly', () => {
    const states: PaymentState[] = [
      'not_initiated', 'order_created', 'processing', 'pending_verification',
      'paid', 'failed', 'cancelled', 'expired', 'reconciliation_required', 'unavailable',
    ];
    for (const s of states) {
      expect(paymentStateLabel(s)).toBeTruthy();
      expect(paymentStateLabel(s)).not.toBe(s);
    }
  });

  it('treats only settled states as terminal', () => {
    expect(isTerminalPaymentState('paid')).toBe(true);
    expect(isTerminalPaymentState('failed')).toBe(true);
    expect(isTerminalPaymentState('cancelled')).toBe(true);
    expect(isTerminalPaymentState('expired')).toBe(true);
    expect(isTerminalPaymentState('pending_verification')).toBe(false);
    expect(isTerminalPaymentState('processing')).toBe(false);
    expect(isTerminalPaymentState('reconciliation_required')).toBe(false);
    expect(isTerminalPaymentState('order_created')).toBe(false);
  });

  it('allows retry only for safe states', () => {
    expect(canRetryPayment('failed')).toBe(true);
    expect(canRetryPayment('expired')).toBe(true);
    expect(canRetryPayment('cancelled')).toBe(true);
    expect(canRetryPayment('not_initiated')).toBe(true);
    // Uncertain states must never encourage a duplicate payment.
    expect(canRetryPayment('pending_verification')).toBe(false);
    expect(canRetryPayment('processing')).toBe(false);
    expect(canRetryPayment('reconciliation_required')).toBe(false);
    expect(canRetryPayment('paid')).toBe(false);
    expect(canRetryPayment('order_created')).toBe(false);
  });

  it('flags uncertain states that block re-payment', () => {
    expect(isUncertainPaymentState('pending_verification')).toBe(true);
    expect(isUncertainPaymentState('processing')).toBe(true);
    expect(isUncertainPaymentState('reconciliation_required')).toBe(true);
    expect(isUncertainPaymentState('failed')).toBe(false);
    expect(isUncertainPaymentState('paid')).toBe(false);
  });

  it('formats INR without fabricating amounts', () => {
    expect(formatINR(6720)).toBe('₹6,720.00');
    expect(formatINR(0)).toBe('₹0.00');
    expect(formatINR(null)).toBe('—');
    expect(formatINR(undefined)).toBe('—');
    expect(formatINR(NaN)).toBe('—');
  });
});
