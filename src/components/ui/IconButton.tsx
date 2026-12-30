import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import type { IconName } from '@/constants/icons';
import { Colors, Radius } from '@/constants/theme';

export type IconButtonProps = {
  icon: IconName;
  onPress?: () => void;
  accessibilityLabel: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'plain' | 'surface' | 'outline';
  color?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const sizes = { sm: 34, md: 40, lg: 44 } as const;
const iconSizes = { sm: 18, md: 20, lg: 22 } as const;

export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  size = 'md',
  variant = 'plain',
  color = Colors.textPrimary,
  disabled = false,
  style,
}: IconButtonProps) {
  const box = sizes[size];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      hitSlop={6}
      style={({ pressed }) => [
        styles.base,
        {
          width: box,
          height: box,
          borderRadius: variant === 'plain' ? Radius.pill : Radius.md,
          backgroundColor:
            variant === 'surface' ? Colors.surface : variant === 'outline' ? Colors.surface : 'transparent',
          borderWidth: variant === 'outline' ? 1 : 0,
          borderColor: Colors.border,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
        style,
      ]}>
      <AppIcon name={icon} size={iconSizes[size]} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
