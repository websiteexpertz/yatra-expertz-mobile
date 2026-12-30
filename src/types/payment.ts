/**
 * Phase 14 — payment contracts for Cashfree sandbox checkout.
 * All amounts are server-authoritative INR values; the client never computes
 * the payable amount.
 */

export type PaymentServiceType = 'accommodation' | 'cab';

/** Normalized payment states returned by GET /api/user/payments/status. */
export type PaymentState =
  | 'not_initiated'
  | 'order_created'
  | 'processing'
  | 'pending_verification'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'expired'
  | 'reconciliation_required'
  | 'unavailable';

export type PaymentOrder = {
  bookingId: string;
  orderId: string;
  /** Present only for real Cashfree orders — simulated orders omit it. */
  paymentSessionId?: string;
  amount: number;
  currency: 'INR';
  environment: 'sandbox' | 'production';
  /** True when the backend is running the clearly-marked DEV_* simulation. */
  simulation?: boolean;
  redirectUrl?: string;
};

export type PaymentAttemptInfo = {
  orderId: string;
  status: string;
  attempt?: number;
  amount?: number;
  currency?: string;
  environment?: string;
  updatedAt?: string;
};

export type PaymentStatusResponse = {
  type: PaymentServiceType;
  bookingId: string;
  payment: {
    state: PaymentState;
    orderId: string | null;
    orderAmount: number | null;
    amount: number | null;
    currency: string;
    paymentStatus: string | null;
    bookingStatus: string | null;
    paidAt: string | null;
    paymentId: string | null;
    paymentMethod: string | null;
    paymentExpiresAt: string | null;
    inventoryConflict: boolean;
    attempt: PaymentAttemptInfo | null;
    environment: string;
    simulation: boolean;
  };
  booking: {
    bookingReference: string | null;
    propertyName: string | null;
    propertyType: string | null;
    checkIn: string | null;
    checkOut: string | null;
    guests: number | null;
    rooms: number | null;
    roomType: string | null;
    roomItems: unknown[] | null;
    pricing: Record<string, unknown> | null;
    totalPrice: number | null;
    amountToPay: number | null;
    balanceDueAtProperty: number | null;
    paymentOption: string | null;
    cancellationPolicy: Record<string, unknown> | null;
    pickupLocation: string | null;
    dropLocation: string | null;
    travelDate: string | null;
    vehicleType: string | null;
    estimatedFare: number | null;
    fareBreakdown: Record<string, unknown> | null;
    guestName: string | null;
    guestEmail: string | null;
    guestPhone: string | null;
  };
};

export type PendingBooking = {
  _id: string;
  bookingReference?: string;
  paymentStatus?: string;
  bookingStatus?: string;
  amountToPay?: number;
  totalPrice?: number;
  paymentExpiresAt?: string;
  [key: string]: unknown;
};

export type VerifyResult = {
  status: string;
  simulation?: boolean;
  bookingReference?: string;
  estimatedFare?: number;
};
