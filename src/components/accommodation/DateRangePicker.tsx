import { useCallback, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';
import {
  addDays,
  formatDisplayDate,
  isBefore,
  isSameOrAfter,
  monthGrid,
  monthLabel,
  parseDateKey,
  todayKey,
} from '@/utils/dates';

export type DateRangePickerProps = {
  visible: boolean;
  checkIn?: string;
  checkOut?: string;
  /** YYYY-MM-DD dates that cannot be selected (booked/blocked/unknown). */
  unavailableDates?: ReadonlySet<string>;
  /** Minimum nights required (property-level stay rule). */
  minNights?: number;
  /** Maximum nights allowed. */
  maxNights?: number;
  onApply: (checkIn: string, checkOut: string) => void;
  onClose: () => void;
};

type Selection = { checkIn: string | null; checkOut: string | null };

type PickerSheetProps = Omit<DateRangePickerProps, 'visible'>;

/**
 * Reusable native date-range picker. Dates are plain YYYY-MM-DD keys built
 * from LOCAL components — no UTC conversion can shift the selected day.
 * Unavailable dates are rejected at selection time and re-checked at apply.
 *
 * The sheet body mounts only while the modal is visible, so selection state
 * always initializes from the current check-in/check-out props.
 */
export function DateRangePicker(props: DateRangePickerProps) {
  const { visible, onClose } = props;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {visible ? <PickerSheet {...props} /> : null}
    </Modal>
  );
}

function PickerSheet({
  checkIn,
  checkOut,
  unavailableDates,
  minNights = 1,
  maxNights = 90,
  onApply,
  onClose,
}: PickerSheetProps) {
  const [selection, setSelection] = useState<Selection>({ checkIn: checkIn ?? null, checkOut: checkOut ?? null });
  const [view, setView] = useState(() => {
    const d = parseDateKey(checkIn) ?? new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const today = todayKey();

  const shiftMonth = useCallback((delta: number) => {
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }, []);

  const isUnavailable = useCallback(
    (key: string) => {
      if (isBefore(key, today)) return true;
      return unavailableDates?.has(key) === true;
    },
    [today, unavailableDates]
  );

  const handleDay = useCallback(
    (key: string) => {
      if (isUnavailable(key)) return;
      setSelection((sel) => {
        // No check-in yet, or re-selecting after a complete range → start over.
        if (!sel.checkIn || (sel.checkIn && sel.checkOut)) {
          return { checkIn: key, checkOut: null };
        }
        // Second tap = check-out. Must be after check-in with valid nights.
        if (isBefore(key, sel.checkIn)) {
          return { checkIn: key, checkOut: null };
        }
        const nights = Math.round(
          (parseDateKey(key)!.getTime() - parseDateKey(sel.checkIn)!.getTime()) / 86_400_000
        );
        if (nights < minNights || nights > maxNights) return sel;
        // Check every night in [checkIn, checkOut) is available.
        let cur: string | null = sel.checkIn;
        while (cur && isBefore(cur, key)) {
          if (isUnavailable(cur)) return sel;
          cur = addDays(cur, 1);
        }
        return { checkIn: sel.checkIn, checkOut: key };
      });
    },
    [isUnavailable, minNights, maxNights]
  );

  const rangeValid =
    selection.checkIn &&
    selection.checkOut &&
    isSameOrAfter(selection.checkOut, addDays(selection.checkIn, minNights) ?? '') &&
    (() => {
      const n = Math.round(
        (parseDateKey(selection.checkOut)!.getTime() - parseDateKey(selection.checkIn)!.getTime()) / 86_400_000
      );
      return n >= minNights && n <= maxNights;
    })();

  const cells = monthGrid(view.year, view.month);

  return (
    <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <AppText variant="sectionHeading">Select dates</AppText>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close date picker" hitSlop={8}>
              <AppIcon name="close" size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <AppText variant="caption" color="textSecondary">Check-in</AppText>
              <AppText variant="body" style={styles.summaryValue}>
                {selection.checkIn ? formatDisplayDate(selection.checkIn) : 'Select'}
              </AppText>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <AppText variant="caption" color="textSecondary">Check-out</AppText>
              <AppText variant="body" style={styles.summaryValue}>
                {selection.checkOut ? formatDisplayDate(selection.checkOut) : 'Select'}
              </AppText>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <AppText variant="caption" color="textSecondary">Nights</AppText>
              <AppText variant="body" style={styles.summaryValue}>
                {selection.checkIn && selection.checkOut
                  ? String(Math.round((parseDateKey(selection.checkOut)!.getTime() - parseDateKey(selection.checkIn)!.getTime()) / 86_400_000))
                  : '—'}
              </AppText>
            </View>
          </View>

          <View style={styles.monthNav}>
            <Pressable onPress={() => shiftMonth(-1)} accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={8} style={styles.navBtn}>
              <AppIcon name="chevronLeft" size={20} color={Colors.primary} />
            </Pressable>
            <AppText variant="cardTitle">{monthLabel(view.year, view.month)}</AppText>
            <Pressable onPress={() => shiftMonth(1)} accessibilityRole="button" accessibilityLabel="Next month" hitSlop={8} style={styles.navBtn}>
              <AppIcon name="chevronRight" size={20} color={Colors.primary} />
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <AppText key={i} variant="caption" color="textMuted" style={styles.weekCell}>
                {d}
              </AppText>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((cell) => {
              const unavailable = isUnavailable(cell.key);
              const isStart = cell.key === selection.checkIn;
              const isEnd = cell.key === selection.checkOut;
              const inRange =
                selection.checkIn &&
                selection.checkOut &&
                isSameOrAfter(cell.key, selection.checkIn) &&
                isBefore(cell.key, selection.checkOut);
              return (
                <Pressable
                  key={cell.key}
                  onPress={() => handleDay(cell.key)}
                  disabled={unavailable || !cell.inMonth}
                  accessibilityRole="button"
                  accessibilityLabel={formatDisplayDate(cell.key)}
                  accessibilityState={{ disabled: unavailable || !cell.inMonth, selected: isStart || isEnd }}
                  style={({ pressed }) => [
                    styles.dayCell,
                    inRange && styles.dayInRange,
                    (isStart || isEnd) && styles.dayEdge,
                    !cell.inMonth && styles.dayOutside,
                    pressed && !unavailable && styles.dayPressed,
                  ]}>
                  <View style={[styles.dayCircle, (isStart || isEnd) && styles.dayCircleActive]}>
                    <AppText
                      variant="caption"
                      color={isStart || isEnd ? 'textOnPrimary' : unavailable ? 'textMuted' : 'textPrimary'}
                      style={styles.dayText}>
                      {cell.day}
                    </AppText>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.legendRow}>
            <View style={[styles.legendDot, styles.legendAvailable]} />
            <AppText variant="caption" color="textSecondary">Available</AppText>
            <View style={[styles.legendDot, styles.legendUnavailable]} />
            <AppText variant="caption" color="textSecondary">Unavailable</AppText>
          </View>

          <View style={styles.actions}>
            <AppButton
              title="Clear"
              variant="outline"
              size="small"
              onPress={() => setSelection({ checkIn: null, checkOut: null })}
            />
            <AppButton
              title="Apply"
              size="small"
              disabled={!rangeValid}
              onPress={() => {
                if (selection.checkIn && selection.checkOut) {
                  onApply(selection.checkIn, selection.checkOut);
                  onClose();
                }
              }}
            />
          </View>
        </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  summaryItem: { flex: 1 },
  summaryValue: { fontWeight: '600', marginTop: 2 },
  summaryDivider: { width: 1, height: 28, backgroundColor: Colors.border, marginHorizontal: Spacing.sm },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  navBtn: { padding: Spacing.sm },
  weekRow: { flexDirection: 'row', marginBottom: Spacing.xs },
  weekCell: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: '14.285%', alignItems: 'center', paddingVertical: 4 },
  dayInRange: { backgroundColor: Colors.primaryLight },
  dayEdge: {},
  dayOutside: { opacity: 0.35 },
  dayPressed: { opacity: 0.7 },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircleActive: { backgroundColor: Colors.primary },
  dayText: { fontWeight: '600' },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.md,
    justifyContent: 'center',
  },
  legendDot: { width: 10, height: 10, borderRadius: 5, marginLeft: Spacing.md },
  legendAvailable: { backgroundColor: Colors.success },
  legendUnavailable: { backgroundColor: Colors.error },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
});
