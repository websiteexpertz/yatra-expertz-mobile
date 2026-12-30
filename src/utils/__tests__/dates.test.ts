import {
  addDays,
  formatNightCount,
  isValidDateKey,
  monthGrid,
  nightsBetween,
  parseDateKey,
  toDateKey,
} from '@/utils/dates';

describe('parseDateKey / isValidDateKey', () => {
  it('parses valid YYYY-MM-DD keys', () => {
    expect(parseDateKey('2026-02-28')).not.toBeNull();
    expect(isValidDateKey('2026-12-31')).toBe(true);
  });

  it('rejects malformed and overflow dates', () => {
    expect(parseDateKey('2026-2-3')).toBeNull();
    expect(parseDateKey('2026-13-01')).toBeNull();
    expect(parseDateKey('2026-02-31')).toBeNull(); // Feb has no 31st
    expect(parseDateKey('2025-02-29')).toBeNull(); // non-leap year
    expect(parseDateKey('2024-02-29')).not.toBeNull(); // leap day
    expect(parseDateKey('')).toBeNull();
    expect(parseDateKey(null)).toBeNull();
  });
});

describe('nightsBetween', () => {
  it('counts nights as checkout minus checkin', () => {
    expect(nightsBetween('2026-01-10', '2026-01-12')).toBe(2);
    expect(nightsBetween('2026-01-10', '2026-01-11')).toBe(1);
  });

  it('handles month and year boundaries', () => {
    expect(nightsBetween('2026-01-31', '2026-02-02')).toBe(2);
    expect(nightsBetween('2026-12-31', '2027-01-02')).toBe(2);
    expect(nightsBetween('2024-02-28', '2024-03-01')).toBe(2); // leap year
  });

  it('returns negative for reversed ranges and NaN for invalid keys', () => {
    expect(nightsBetween('2026-01-12', '2026-01-10')).toBe(-2);
    expect(nightsBetween('bad', '2026-01-10')).toBeNaN();
  });
});

describe('addDays / toDateKey', () => {
  it('crosses month and year boundaries without timezone drift', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
  });

  it('returns null for invalid keys', () => {
    expect(addDays('nope', 1)).toBeNull();
  });

  it('toDateKey uses local components', () => {
    const d = new Date(2026, 0, 5, 23, 30);
    expect(toDateKey(d)).toBe('2026-01-05');
  });
});

describe('monthGrid', () => {
  it('always returns 42 Monday-first cells', () => {
    const grid = monthGrid(2026, 0); // January 2026
    expect(grid).toHaveLength(42);
    // Jan 1 2026 is a Thursday → Monday-first offset puts Dec 29 2025 first.
    expect(grid[0].key).toBe('2025-12-29');
    const inMonth = grid.filter((c) => c.inMonth);
    expect(inMonth).toHaveLength(31);
    expect(inMonth[0].key).toBe('2026-01-01');
    expect(inMonth[30].key).toBe('2026-01-31');
  });

  it('handles February in a leap year', () => {
    const grid = monthGrid(2024, 1);
    expect(grid.filter((c) => c.inMonth)).toHaveLength(29);
  });
});

describe('formatNightCount', () => {
  it('pluralizes correctly', () => {
    expect(formatNightCount(1)).toBe('1 night');
    expect(formatNightCount(3)).toBe('3 nights');
  });
});
