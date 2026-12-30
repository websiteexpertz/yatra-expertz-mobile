import { SymbolView } from 'expo-symbols';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { iconMap, type IconName } from '@/constants/icons';
import { Colors } from '@/constants/theme';

export type AppIconProps = {
  name: IconName;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function AppIcon({ name, size = 22, color = Colors.textPrimary, style, accessibilityLabel }: AppIconProps) {
  const spec = iconMap[name];
  return (
    <SymbolView
      name={{ ios: spec.ios, android: spec.android, web: spec.web }}
      size={size}
      tintColor={color}
      resizeMode="scaleAspectFit"
      accessible={!!accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      style={[styles.icon, { width: size, height: size }, style]}
    />
  );
}

const styles = StyleSheet.create({
  icon: {
    // SymbolView renders an image; keep it from stretching.
  },
});
