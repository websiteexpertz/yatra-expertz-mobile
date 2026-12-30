import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { FilterChip } from '@/components/ui/FilterChip';
import type { IconName } from '@/constants/icons';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type ChoiceOption<T extends string> = { value: T; label: string };

export type SegmentedChoiceProps<T extends string> = {
  label?: string;
  options: ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** Horizontal chip selector used for trip type, class, bus type etc. */
export function SegmentedChoice<T extends string>({ label, options, value, onChange }: SegmentedChoiceProps<T>) {
  return (
    <View style={styles.wrap}>
      {label ? (
        <AppText variant="bodySecondary" color="textSecondary" style={styles.label}>
          {label}
        </AppText>
      ) : null}
      <View style={styles.row}>
        {options.map((o) => (
          <FilterChip
            key={o.value}
            label={o.label}
            selected={value === o.value}
            onPress={() => onChange(o.value)}
          />
        ))}
      </View>
    </View>
  );
}

export type ConsentToggleProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
};

/** Consent checkbox row required before enquiry submission. */
export function ConsentToggle({ checked, onChange, label }: ConsentToggleProps) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={styles.consentRow}>
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked ? <AppIcon name="check" size={14} color={Colors.textOnPrimary} /> : null}
      </View>
      <AppText variant="caption" color="textSecondary" style={styles.consentLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.xs },
  label: { marginBottom: Spacing.xxs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, paddingVertical: Spacing.xs },
  box: {
    width: 22,
    height: 22,
    borderRadius: Radius.sm,
    borderWidth: 1.5,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    marginTop: 1,
  },
  boxChecked: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  consentLabel: { flex: 1, lineHeight: 18 },
  banner: {
    flexDirection: 'row',
    gap: Spacing.sm,
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.md,
    padding: Spacing.md,
    alignItems: 'flex-start',
  },
  bannerText: { flex: 1, gap: 2 },
  bannerTitle: { fontWeight: '600' },
});

export type InfoBannerProps = {
  icon?: IconName;
  title: string;
  message: string;
};

/** Honest informational banner (pending/unpaid/dataset labels). */
export function InfoBanner({ icon = 'info', title, message }: InfoBannerProps) {
  return (
    <View style={styles.banner}>
      <AppIcon name={icon} size={18} color={Colors.primary} />
      <View style={styles.bannerText}>
        <AppText variant="bodySecondary" style={styles.bannerTitle}>
          {title}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {message}
        </AppText>
      </View>
    </View>
  );
}
