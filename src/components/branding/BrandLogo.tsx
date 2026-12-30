import { Image } from 'expo-image';

const LOGO = require('@/assets/images/logo.webp');

export type BrandLogoProps = {
  width?: number;
  height?: number;
  /** 'default' for light backgrounds, 'onDark' kept for API compatibility (logo asset is unchanged). */
  variant?: 'default' | 'onDark';
  accessibilityLabel?: string;
};

/** Official Yatra Expertz logo. Preserves aspect ratio via `contentFit="contain"`. */
export function BrandLogo({ width = 120, height = 40, accessibilityLabel = 'Yatra Expertz' }: BrandLogoProps) {
  return (
    <Image
      source={LOGO}
      style={{ width, height }}
      contentFit="contain"
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="image"
    />
  );
}
