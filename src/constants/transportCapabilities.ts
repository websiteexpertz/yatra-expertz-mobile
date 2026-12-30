import type { TransportKind } from '@/types/transport';

/**
 * Phase 9 capability registry — the single source of truth for what each
 * transportation module can honestly do. Screens read this to label
 * flows correctly; nothing here may claim inventory, fares-as-final,
 * confirmed bookings or ticketing that the backend cannot produce.
 */
export type TransportCapability = {
  kind: TransportKind;
  title: string;
  /** What the module actually does end-to-end. */
  mode: 'enquiry' | 'booking-request' | 'information';
  /** Short honest description shown on the module landing screen. */
  summary: string;
  /** Whether a priced/fare estimate is produced before submission. */
  fareEstimate: boolean;
  /** Whether results can be persisted as pending records. */
  createsRecord: boolean;
  /** Live tracking availability (always false in Phase 9). */
  liveTracking: false;
  /** Whether payment is collected (never in Phase 9). */
  paymentCollected: false;
  /** Route path under src/app. */
  path: string;
};

export const TRANSPORT_CAPABILITIES: Record<TransportKind, TransportCapability> = {
  flight: {
    kind: 'flight',
    title: 'Flights',
    mode: 'enquiry',
    summary: 'Share your travel plans and our flight desk will send verified options and fares.',
    fareEstimate: false,
    createsRecord: true,
    liveTracking: false,
    paymentCollected: false,
    path: '/flights',
  },
  bus: {
    kind: 'bus',
    title: 'Buses',
    mode: 'enquiry',
    summary: 'Tell us your route and dates — we will check bus options and get back to you.',
    fareEstimate: false,
    createsRecord: true,
    liveTracking: false,
    paymentCollected: false,
    path: '/buses',
  },
  cab: {
    kind: 'cab',
    title: 'Cabs',
    mode: 'booking-request',
    summary: 'Check fares, pick a vehicle and send a booking request. Our team confirms availability and final fare — no payment is collected now.',
    fareEstimate: true,
    createsRecord: true,
    liveTracking: false,
    paymentCollected: false,
    path: '/cabs',
  },
  train: {
    kind: 'train',
    title: 'Trains',
    mode: 'information',
    summary: 'Search scheduled trains and view timetables. Live running status is not available yet — for bookings, contact our travel desk.',
    fareEstimate: false,
    createsRecord: false,
    liveTracking: false,
    paymentCollected: false,
    path: '/trains',
  },
};

export const TRANSPORT_KINDS: TransportKind[] = ['flight', 'bus', 'cab', 'train'];

export function transportCapability(kind: string | undefined): TransportCapability | null {
  if (!kind) return null;
  return (TRANSPORT_CAPABILITIES as Record<string, TransportCapability>)[kind] ?? null;
}
