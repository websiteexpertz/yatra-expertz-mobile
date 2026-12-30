import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type CounterFieldProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
};

/** Simple − / value / + stepper for passenger and luggage counts. */
export function CounterField({ label, value, onChange, min = 0, max = 20 }: CounterFieldProps) {
  const step = (delta: number) => {
    const next = value + delta;
    if (next >= min && next <= max) onChange(next);
  };
  return (
    <View style={styles.row}>
      <AppText variant="body" style={styles.label}>
        {label}
      </AppText>
      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          disabled={value <= min}
          onPress={() => step(-1)}
          style={({ pressed }) => [styles.btn, (pressed || value <= min) && styles.btnDim]}>
          <AppIcon name="minus" size={16} color={Colors.textPrimary} />
        </Pressable>
        <AppText variant="cardTitle" style={styles.value}>
          {value}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          disabled={value >= max}
          onPress={() => step(1)}
          style={({ pressed }) => [styles.btn, (pressed || value >= max) && styles.btnDim]}>
          <AppIcon name="plus" size={16} color={Colors.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
  },
  label: { flex: 1 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  btn: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
  },
  btnDim: { opacity: 0.4 },
  value: { minWidth: 24, textAlign: 'center' },
});
