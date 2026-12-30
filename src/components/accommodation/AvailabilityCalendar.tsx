import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import type { AvailabilityInfo } from '@/types/accommodation';
import { formatDisplayDate, isBefore, monthGrid, monthLabel, parseDateKey, todayKey } from '@/utils/dates';
import { Colors, Spacing } from '@/constants/theme';

export type AvailabilityCalendarProps = {
  availability?: AvailabilityInfo;
  checkIn?: string;
  checkOut?: string;
  minNights?: number;
  onSelectRange?: (checkIn: string, checkOut: string) => void;
};

/**
 * Read-only availability calendar. Distinguishes available / booked-or-blocked
 * / past / not-yet-loaded states honestly — a failed fetch never renders as
 * available. When `onSelectRange` is provided the calendar becomes selectable.
 */
export function AvailabilityCalendar({ availability, checkIn, checkOut, minNights = 1, onSelectRange }: AvailabilityCalendarProps) {
  const [view, setView] = useState(() => {
    const d = parseDateKey(checkIn) ?? new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [pending, setPending] = useState<{ checkIn: string | null; checkOut: string | null }>({ checkIn: null, checkOut: null });
  const today = todayKey();
  const booked = useMemo(() => new Set(availability?.bookedDates ?? []), [availability]);
  const loaded = availability?.status === 'ok';

  const shift = (delta: number) =>
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  const dayState = (key: string): 'past' | 'booked' | 'available' | 'unknown' => {
    if (isBefore(key, today)) return 'past';
    if (!loaded) return 'unknown';
    if (booked.has(key)) return 'booked';
    return 'available';
  };

  const selectable = !!onSelectRange && loaded;

  const handleDay = (key: string) => {
    if (!selectable || dayState(key) !== 'available') return;
    setPending((sel) => {
      if (!sel.checkIn || (sel.checkIn && sel.checkOut)) return { checkIn: key, checkOut: null };
      if (isBefore(key, sel.checkIn)) return { checkIn: key, checkOut: null };
      const nights = Math.round((parseDateKey(key)!.getTime() - parseDateKey(sel.checkIn)!.getTime()) / 86400000);
      if (nights < minNights) return sel;
      // Verify every night is available.
      let cur = sel.checkIn;
      while (cur && isBefore(cur, key)) {
        if (dayState(cur) !== 'available') return sel;
        cur = addOne(cur);
      }
      onSelectRange(sel.checkIn!, key);
      return { checkIn: sel.checkIn, checkOut: key };
    });
  };

  const cells = monthGrid(view.year, view.month);

  return (
    <View style={styles.wrap}>
      <View style={styles.monthNav}>
        <Pressable onPress={() => shift(-1)} accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={8} style={styles.navBtn}>
          <AppIcon name="chevronLeft" size={18} color={Colors.primary} />
        </Pressable>
        <AppText variant="cardTitle">{monthLabel(view.year, view.month)}</AppText>
        <Pressable onPress={() => shift(1)} accessibilityRole="button" accessibilityLabel="Next month" hitSlop={8} style={styles.navBtn}>
          <AppIcon name="chevronRight" size={18} color={Colors.primary} />
        </Pressable>
      </View>

      {!loaded ? (
        <AppText variant="caption" color="textSecondary" style={styles.statusNote}>
          {availability?.status === 'error'
            ? 'Availability could not be loaded — dates are unverified.'
            : 'Checking availability…'}
        </AppText>
      ) : null}

      <View style={styles.weekRow}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <AppText key={i} variant="caption" color="textMuted" style={styles.weekCell}>{d}</AppText>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((cell) => {
          const state = dayState(cell.key);
          const isSel = cell.key === checkIn || cell.key === checkOut || cell.key === pending.checkIn || cell.key === pending.checkOut;
          return (
            <Pressable
              key={cell.key}
              onPress={() => handleDay(cell.key)}
              disabled={!cell.inMonth || state === 'past' || state === 'booked' || state === 'unknown' || !selectable}
              accessibilityRole="button"
              accessibilityLabel={formatDisplayDate(cell.key)}
              accessibilityState={{ disabled: !cell.inMonth || state !== 'available', selected: isSel }}
              style={[styles.dayCell, !cell.inMonth && styles.dayOutside]}>
              <View
                style={[
                  styles.dayCircle,
                  state === 'booked' && styles.dayBooked,
                  isSel && styles.daySelected,
                  state === 'past' && styles.dayPast,
                  state === 'unknown' && styles.dayUnknown,
                ]}>
                <AppText
                  variant="caption"
                  color={isSel ? 'textOnPrimary' : state === 'available' ? 'textPrimary' : 'textMuted'}
                  style={styles.dayText}>
                  {cell.day}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.legendRow}>
        <LegendDot color={Colors.success} label="Available" />
        <LegendDot color={Colors.error} label="Booked/Blocked" />
        <LegendDot color={Colors.borderStrong} label="Past" />
      </View>
    </View>
  );
}

function addOne(key: string): string {
  const d = parseDateKey(key);
  if (!d) return key;
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <AppText variant="caption" color="textSecondary">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { padding: Spacing.xs },
  statusNote: { textAlign: 'center' },
  weekRow: { flexDirection: 'row' },
  weekCell: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: '14.285%', alignItems: 'center', paddingVertical: 3 },
  dayOutside: { opacity: 0.3 },
  dayCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBooked: { backgroundColor: Colors.errorBackground },
  daySelected: { backgroundColor: Colors.primary },
  dayPast: { opacity: 0.4 },
  dayUnknown: { borderWidth: 1, borderColor: Colors.border, borderStyle: 'dashed' },
  dayText: { fontWeight: '600' },
  legendRow: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.lg, marginTop: Spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
});
