import type { EnquiryCategory } from '@/types/trips';

export type ParsedTripKey =
  | { source: 'booking'; id: string }
  | { source: 'cabBooking'; id: string }
  | { source: 'enquiry'; category: EnquiryCategory; id: string }
  | null;

const ENQUIRY_CATEGORIES = new Set<EnquiryCategory>(['property', 'package', 'service']);

/**
 * Decode a composite trip key produced by the My Trips normalizers:
 *   `booking:<objectId>` | `cabBooking:<objectId>` | `enquiry:<category>:<objectId>`
 * Returns null for malformed keys — callers render an honest error state.
 */
export function parseTripKey(key: string): ParsedTripKey {
  if (!key) return null;
  const parts = decodeURIComponent(key).split(':');
  if (parts[0] === 'booking' && parts.length === 2 && parts[1]) {
    return { source: 'booking', id: parts[1] };
  }
  if (parts[0] === 'cabBooking' && parts.length === 2 && parts[1]) {
    return { source: 'cabBooking', id: parts[1] };
  }
  if (
    parts[0] === 'enquiry' &&
    parts.length === 3 &&
    ENQUIRY_CATEGORIES.has(parts[1] as EnquiryCategory) &&
    parts[2]
  ) {
    return { source: 'enquiry', category: parts[1] as EnquiryCategory, id: parts[2] };
  }
  return null;
}

/** Inverse of the record.key format — used when navigating to details. */
export function tripDetailPath(record: { key: string }): string {
  return `/trip/${encodeURIComponent(record.key)}`;
}
