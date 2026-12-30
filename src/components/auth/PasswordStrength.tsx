import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { passwordIssues } from '@/utils/authValidation';
import { Colors, Radius, Spacing } from '@/constants/theme';

const REQUIREMENTS = [
  { key: 'length', label: 'At least 8 characters' },
  { key: 'lower', label: 'One lowercase letter' },
  { key: 'upper', label: 'One uppercase letter' },
  { key: 'number', label: 'One number' },
] as const;

/** Live password-policy checklist aligned with the server rules. */
export function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  const issues = passwordIssues(password);
  const passed = (key: string) => {
    if (key === 'length') return password.length >= 8;
    if (key === 'lower') return /[a-z]/.test(password);
    if (key === 'upper') return /[A-Z]/.test(password);
    return /\d/.test(password);
  };

  return (
    <View style={styles.wrap} accessibilityLabel="Password requirements">
      {REQUIREMENTS.map((r) => {
        const ok = passed(r.key);
        return (
          <View key={r.key} style={styles.row}>
            <AppIcon
              name={ok ? 'checkCircle' : 'close'}
              size={14}
              color={ok ? Colors.success : Colors.textMuted}
            />
            <AppText variant="caption" color={ok ? 'success' : 'textSecondary'}>
              {r.label}
            </AppText>
          </View>
        );
      })}
      {issues.length > 0 ? null : (
        <AppText variant="caption" color="success">
          Password meets requirements
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xxs,
    width: '48%',
  },
});
