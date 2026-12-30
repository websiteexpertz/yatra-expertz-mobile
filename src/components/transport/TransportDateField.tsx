import { useCallback, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';
import {
  formatDisplayDate,
  isBefore,
  monthGrid,
  monthLabel,
  parseDateKey,
  todayKey,
} from '@/utils/dates';

export type TransportDateFieldProps = {
  label: string;
  required?: boolean;
  /** Selected date as YYYY-MM-DD (local components — timezone safe). */
  value?: string;
  onChange: (dateKey: string) => void;
  /** Earliest selectable date (inclusive). Defaults to today. */
  minDateKey?: string;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
};

/**
 * Single-date picker for transportation forms. Reuses the Phase 8
 * calendar grid utilities (utils/dates) — dates are local YYYY-MM-DD
 * keys, so no UTC shift can move the selected day. Past dates and any
 * date before `minDateKey` are disabled; same-day selection is allowed.
 */
export function TransportDateField({
  label,
  required = false,
  value,
  onChange,
  minDateKey,
  placeholder = 'Select date',
  error,
  disabled = false,
}: TransportDateFieldProps) {
  const [visible, setVisible] = useState(false);
  const today = todayKey();
  const earliest = minDateKey && minDateKey > today ? minDateKey : today;

  const [view, setView] = useState(() => {
    const d = parseDateKey(value) ?? parseDateKey(earliest) ?? new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const open = () => {
    if (disabled) return;
    const d = parseDateKey(value) ?? parseDateKey(earliest) ?? new Date();
    setView({ year: d.getFullYear(), month: d.getMonth() });
    setVisible(true);
  };

  const shiftMonth = useCallback((delta: number) => {
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }, []);

  const cells = monthGrid(view.year, view.month);
  const borderColor = error ? Colors.error : Colors.border;

  return (
    <View>
      <AppText variant="bodySecondary" color="textSecondary" style={styles.label}>
        {label}
        {required ? <AppText color="error"> *</AppText> : null}
      </AppText>
      <Pressable
        onPress={open}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? formatDisplayDate(value) : placeholder}`}
        accessibilityState={{ disabled }}
        style={({ pressed }) => [
          styles.field,
          { borderColor },
          pressed && !disabled && styles.fieldPressed,
          disabled && styles.fieldDisabled,
        ]}>
        <AppIcon name="calendar" size={18} color={Colors.primary} />
        <AppText variant="body" color={value ? 'textPrimary' : 'textMuted'} style={styles.fieldText}>
          {value ? formatDisplayDate(value) : placeholder}
        </AppText>
        <AppIcon name="chevronDown" size={16} color={Colors.textMuted} />
      </Pressable>
      {error ? (
        <AppText variant="caption" color="error" style={styles.error}>
          {error}
        </AppText>
      ) : null}

      <Modal visible={visible} transparent animationType="slide" onRequestClose={() => setVisible(false)}>
        {visible ? (
          <View style={styles.backdrop}>
            <View style={styles.sheet}>
              <View style={styles.header}>
                <AppText variant="sectionHeading">{label}</AppText>
                <Pressable
                  onPress={() => setVisible(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Close date picker"
                  hitSlop={8}>
                  <AppIcon name="close" size={20} color={Colors.textSecondary} />
                </Pressable>
              </View>

              <View style={styles.summary}>
                <AppText variant="body" style={styles.summaryValue}>
                  {value ? formatDisplayDate(value) : 'Select a date'}
                </AppText>
                <AppText variant="caption" color="textMuted">
                  {formatDisplayDate(earliest)} onwards
                </AppText>
              </View>

              <View style={styles.monthNav}>
                <Pressable
                  onPress={() => shiftMonth(-1)}
                  accessibilityRole="button"
                  accessibilityLabel="Previous month"
                  hitSlop={8}
                  style={styles.navBtn}>
                  <AppIcon name="chevronLeft" size={20} color={Colors.primary} />
                </Pressable>
                <AppText variant="cardTitle">{monthLabel(view.year, view.month)}</AppText>
                <Pressable
                  onPress={() => shiftMonth(1)}
                  accessibilityRole="button"
                  accessibilityLabel="Next month"
                  hitSlop={8}
                  style={styles.navBtn}>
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
                  const disabledDay = !cell.inMonth || isBefore(cell.key, earliest);
                  const selected = cell.key === value;
                  return (
                    <Pressable
                      key={cell.key}
                      onPress={() => {
                        onChange(cell.key);
                        setVisible(false);
                      }}
                      disabled={disabledDay}
                      accessibilityRole="button"
                      accessibilityLabel={formatDisplayDate(cell.key)}
                      accessibilityState={{ disabled: disabledDay, selected }}
                      style={({ pressed }) => [
                        styles.dayCell,
                        selected && styles.daySelected,
                        pressed && !disabledDay && styles.dayPressed,
                        disabledDay && styles.dayDisabled,
                      ]}>
                      <AppText
                        variant="body"
                        color={selected ? 'textOnPrimary' : disabledDay ? 'textMuted' : 'textPrimary'}
                        style={styles.dayText}>
                        {cell.day}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        ) : null}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: Spacing.xs },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    minHeight: 48,
  },
  fieldPressed: { borderColor: Colors.primary },
  fieldDisabled: { opacity: 0.5 },
  fieldText: { flex: 1 },
  error: { marginTop: Spacing.xxs },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  summary: { alignItems: 'center', marginBottom: Spacing.md, gap: 2 },
  summaryValue: { fontWeight: '600' },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  navBtn: { padding: Spacing.sm },
  weekRow: { flexDirection: 'row' },
  weekCell: { flex: 1, textAlign: 'center', paddingVertical: Spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  daySelected: { backgroundColor: Colors.primary },
  dayPressed: { backgroundColor: Colors.primaryLight },
  dayDisabled: { opacity: 0.35 },
  dayText: { fontWeight: '500' },
});
