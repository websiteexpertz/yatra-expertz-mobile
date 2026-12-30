import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type PasswordInputProps = {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  error?: string;
  autoComplete?: 'password' | 'new-password';
  textContentType?: 'password' | 'newPassword';
  autoFocus?: boolean;
};

/** Password field with visibility toggle and accessible labeling. */
export function PasswordInput({
  label = 'Password',
  value,
  onChangeText,
  placeholder = 'Enter password',
  error,
  autoComplete = 'password',
  textContentType = 'password',
  autoFocus = false,
}: PasswordInputProps) {
  const [hidden, setHidden] = useState(true);

  return (
    <View style={styles.wrap}>
      <AppText variant="bodySecondary" color="textSecondary" style={styles.label}>
        {label}
      </AppText>
      <View style={[styles.field, error ? styles.fieldError : null]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={Colors.textMuted}
          secureTextEntry={hidden}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={autoComplete}
          textContentType={textContentType}
          autoFocus={autoFocus}
          accessibilityLabel={label}
          style={styles.input}
        />
        <Pressable
          onPress={() => setHidden((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          hitSlop={8}
          style={styles.toggle}>
          <AppIcon name={hidden ? 'eye' : 'eyeOff'} size={20} color={Colors.textMuted} />
        </Pressable>
      </View>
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
  label: {
    fontWeight: '500',
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
  },
  fieldError: {
    borderColor: Colors.error,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: Colors.textPrimary,
    paddingVertical: 0,
  },
  toggle: {
    padding: Spacing.xs,
  },
});
