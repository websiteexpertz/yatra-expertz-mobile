import { Text, type TextProps, type TextStyle } from 'react-native';

import { Colors, Typography, type TypographyVariant } from '@/constants/theme';

export type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: keyof typeof Colors | string;
  align?: TextStyle['textAlign'];
};

export function AppText({ variant = 'body', color = 'textPrimary', align, style, ...rest }: AppTextProps) {
  const resolvedColor = color in Colors ? Colors[color as keyof typeof Colors] : color;
  return (
    <Text
      allowFontScaling
      maxFontSizeMultiplier={1.4}
      style={[Typography[variant], { color: resolvedColor, textAlign: align }, style]}
      {...rest}
    />
  );
}
