import type { EnquiryContact } from '@/types/transport';

/**
 * Phase 9 transport form helpers — validation and idempotency keys.
 * No invented data: every helper only checks shape, never fabricates.
 */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s-]{7,19}$/;

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isValidDateKey(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

/** Date must be today or later. */
export function isFutureOrToday(value: string): boolean {
  return isValidDateKey(value) && value >= todayISO();
}

export function validateEnquiryContact(contact: EnquiryContact): string | null {
  if (!contact.fullName.trim()) return 'Enter your full name.';
  if (!EMAIL_RE.test(contact.email.trim())) return 'Enter a valid email address.';
  if (!PHONE_RE.test(contact.mobile.trim())) return 'Enter a valid mobile number.';
  return null;
}

/**
 * Client idempotency key for enquiry submission — safe charset per the
 * backend contract (/^[A-Za-z0-9_-]{8,64}$/). Generated once per draft
 * session and reused on retry so a double-submit cannot duplicate.
 */
export function newClientRequestId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  return `${prefix}-${stamp}-${rand}`.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
}

export function formatINR(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '—';
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
