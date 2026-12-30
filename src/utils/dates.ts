/**
 * Date helpers for accommodation stay selection.
 *
 * Backend convention (verified): check-in inclusive, check-out exclusive,
 * dates exchanged as plain 'YYYY-MM-DD' strings. All parsing/building is
 * done with LOCAL date components (never toISOString on a Date, which would
 * shift the day in non-UTC timezones).
 */

export const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Local-safe YYYY-MM-DD key for a Date. */
export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Parse 'YYYY-MM-DD' into a local Date at midnight. Returns null when invalid. */
export function parseDateKey(key: string | undefined | null): Date | null {
  if (!key || !DATE_KEY_RE.test(key)) return null;
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  // Reject overflow dates like 2025-02-31.
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

export function isValidDateKey(key: string | undefined | null): key is string {
  return parseDateKey(key) !== null;
}

/** Whole days between two date keys (checkout - checkin). Negative when reversed. */
export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = parseDateKey(checkIn);
  const b = parseDateKey(checkOut);
  if (!a || !b) return NaN;
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

export function addDays(key: string, days: number): string | null {
  const d = parseDateKey(key);
  if (!d) return null;
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

export function isBefore(a: string, b: string): boolean {
  return a < b; // ISO keys compare lexicographically
}

export function isSameOrAfter(a: string, b: string): boolean {
  return a >= b;
}

export function todayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export type MonthGridDay = {
  key: string;
  day: number;
  inMonth: boolean;
};

/** 6-week (42-cell) grid of 'YYYY-MM-DD' keys for a month, Monday-first. */
export function monthGrid(year: number, monthIndex: number): MonthGridDay[] {
  const first = new Date(year, monthIndex, 1);
  // Monday-first offset (JS getDay: 0=Sun..6=Sat → Mon=0..Sun=6)
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(year, monthIndex, 1 - offset);
  const cells: MonthGridDay[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    cells.push({ key: toDateKey(d), day: d.getDate(), inMonth: d.getMonth() === monthIndex });
  }
  return cells;
}

export function monthLabel(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

/** Human display: '12 Jan 2026'. */
export function formatDisplayDate(key: string): string {
  const d = parseDateKey(key);
  if (!d) return key;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatNightCount(nights: number): string {
  return `${nights} night${nights === 1 ? '' : 's'}`;
}

export const MAX_STAY_NIGHTS = 90;
