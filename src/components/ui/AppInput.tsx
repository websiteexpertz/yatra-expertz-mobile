import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import type { IconName } from '@/constants/icons';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';

export type AppInputProps = TextInputProps & {
  label?: string;
  required?: boolean;
  error?: string;
  leadingIcon?: IconName;
  trailingIcon?: IconName;
  onTrailingIconPress?: () => void;
  containerStyle?: StyleProp<ViewStyle>;
};

export function AppInput({
  label,
  required = false,
  error,
  leadingIcon,
  trailingIcon,
  onTrailingIconPress,
  containerStyle,
  style,
  editable = true,
  secureTextEntry,
  keyboardType,
  ...rest
}: AppInputProps) {
  const [focused, setFocused] = useState(false);
  const hasError = !!error;

  const borderColor = hasError ? Colors.error : focused ? Colors.primary : Colors.border;

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label ? (
        <AppText variant="bodySecondary" color="textSecondary" style={styles.label}>
          {label}
          {required ? <AppText color="error"> *</AppText> : null}
        </AppText>
      ) : null}
      <View
        style={[
          styles.field,
          { borderColor, backgroundColor: editable ? Colors.surface : Colors.surfaceMuted },
        ]}>
        {leadingIcon ? <AppIcon name={leadingIcon} size={18} color={Colors.textMuted} /> : null}
        <TextInput
          accessibilityLabel={label ?? rest.placeholder}
          editable={editable}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType as KeyboardTypeOptions | undefined}
          placeholderTextColor={Colors.textMuted}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.input, !editable && styles.inputDisabled, style]}
          {...rest}
        />
        {trailingIcon ? (
          <Pressable
            onPress={onTrailingIconPress}
            disabled={!onTrailingIconPress}
            accessibilityRole={onTrailingIconPress ? 'button' : undefined}
            accessibilityLabel="Input action"
            hitSlop={8}>
            <AppIcon name={trailingIcon} size={18} color={Colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {hasError ? (
        <AppText variant="caption" color="error" style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.xs,
  },
  label: {
    marginLeft: Spacing.xs,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: Layout.inputHeight,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: Colors.textPrimary,
    paddingVertical: 0,
  },
  inputDisabled: {
    color: Colors.textMuted,
  },
  error: {
    marginLeft: Spacing.xs,
  },
});
