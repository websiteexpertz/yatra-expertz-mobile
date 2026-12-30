import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Colors, Radius, Shadows, Spacing } from '@/constants/theme';

export type AppCardProps = {
  children: React.ReactNode;
  padding?: keyof typeof cardPadding;
  bordered?: boolean;
  shadow?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

const cardPadding = {
  none: 0,
  sm: Spacing.md,
  md: Spacing.lg,
  lg: Spacing.xl,
} as const;

export function AppCard({
  children,
  padding = 'md',
  bordered = false,
  shadow = true,
  onPress,
  accessibilityLabel,
  style,
}: AppCardProps) {
  const baseStyle = [
    styles.card,
    { padding: cardPadding[padding] },
    bordered && styles.bordered,
    shadow && Shadows.card,
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [...baseStyle, pressed && styles.pressed]}
        android_ripple={{ color: Colors.skyBlue }}>
        {children}
      </Pressable>
    );
  }

  return <View style={baseStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  bordered: {
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
});
