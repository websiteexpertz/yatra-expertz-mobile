import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type VerificationCodeInputProps = {
  value: string;
  onChangeText: (code: string) => void;
  length?: number;
  error?: string;
  autoFocus?: boolean;
};

/**
 * 6-digit OTP field — single accessible input with numeric keypad,
 * paste support and one-time-code autofill (iOS/Android).
 */
export function VerificationCodeInput({
  value,
  onChangeText,
  length = 6,
  error,
  autoFocus = true,
}: VerificationCodeInputProps) {
  return (
    <View style={styles.wrap}>
      <TextInput
        value={value}
        onChangeText={(t) => onChangeText(t.replace(/[^0-9]/g, '').slice(0, length))}
        placeholder={'•'.repeat(length)}
        placeholderTextColor={Colors.textMuted}
        keyboardType="number-pad"
        autoFocus={autoFocus}
        autoComplete="sms-otp"
        textContentType="oneTimeCode"
        maxLength={length}
        accessibilityLabel={`Verification code, ${length} digits`}
        style={[styles.input, error ? styles.inputError : null]}
      />
      {error ? (
        <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.xs,
  },
  input: {
    height: 56,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    fontSize: 26,
    letterSpacing: 12,
    textAlign: 'center',
    color: Colors.textPrimary,
    fontWeight: '600',
  },
  inputError: {
    borderColor: Colors.error,
  },
});
