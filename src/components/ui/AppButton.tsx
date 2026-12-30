import { ActivityIndicator, Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import type { IconName } from '@/constants/icons';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';

export type AppButtonVariant = 'primary' | 'secondary' | 'outline' | 'text' | 'destructive';
export type AppButtonSize = 'default' | 'small' | 'compact';

export type AppButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  title: string;
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  leadingIcon?: IconName;
  trailingIcon?: IconName;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<ViewStyle>;
};

const variantStyles: Record<AppButtonVariant, { bg: string; border?: string; text: string; icon: string }> = {
  primary: { bg: Colors.primary, text: Colors.textOnPrimary, icon: Colors.textOnPrimary },
  secondary: { bg: Colors.primaryLight, text: Colors.primaryDark, icon: Colors.primaryDark },
  outline: { bg: Colors.surface, border: Colors.borderStrong, text: Colors.primary, icon: Colors.primary },
  text: { bg: 'transparent', text: Colors.primary, icon: Colors.primary },
  destructive: { bg: Colors.errorBackground, text: Colors.error, icon: Colors.error },
};

export function AppButton({
  title,
  variant = 'primary',
  size = 'default',
  loading = false,
  disabled = false,
  fullWidth = false,
  leadingIcon,
  trailingIcon,
  style,
  textStyle,
  accessibilityLabel,
  ...rest
}: AppButtonProps) {
  const v = variantStyles[variant];
  const isDisabled = disabled || loading;
  const height = size === 'compact' ? Layout.buttonHeightSmall - 8 : size === 'small' ? Layout.buttonHeightSmall : Layout.buttonHeight;
  const textVariant = size === 'default' ? 'button' : 'buttonSmall';
  const iconSize = size === 'default' ? 18 : 16;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        {
          height,
          backgroundColor: v.bg,
          borderColor: v.border,
          borderWidth: v.border ? 1 : 0,
          opacity: isDisabled ? 0.55 : pressed ? 0.85 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator size="small" color={v.icon} />
      ) : (
        <>
          {leadingIcon ? <AppIcon name={leadingIcon} size={iconSize} color={v.icon} /> : null}
          <AppText variant={textVariant} color={v.text} numberOfLines={1} style={[styles.label, textStyle]}>
            {title}
          </AppText>
          {trailingIcon ? <AppIcon name={trailingIcon} size={iconSize} color={v.icon} /> : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    minWidth: 64,
  },
  label: {
    flexShrink: 1,
  },
});
