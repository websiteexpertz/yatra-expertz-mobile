import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { SearchBar } from '@/components/ui/SearchBar';
import { Colors, Radius, Spacing } from '@/constants/theme';

const SCENIC_IMAGE = require('@/assets/images/scenic-header.webp');

export type ScenicHeaderProps = {
  title?: string;
  subtitle?: string;
  showLogo?: boolean;
  showSearch?: boolean;
  searchPlaceholder?: string;
  onSearchPress?: () => void;
  searchValue?: string;
  onSearchChangeText?: (text: string) => void;
  searchAutoFocus?: boolean;
  onNotificationPress?: () => void;
  height?: number;
  children?: React.ReactNode;
};

/**
 * Himalayan scenic header used on the Home tab. Renders the approved scenic
 * image with a navy overlay, logo, title and optional search bar.
 */
export function ScenicHeader({
  title,
  subtitle,
  showLogo = true,
  showSearch = false,
  searchPlaceholder,
  onSearchPress,
  searchValue,
  onSearchChangeText,
  searchAutoFocus = false,
  onNotificationPress,
  height = 210,
  children,
}: ScenicHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { height: height + insets.top }]}>
      <Image
        source={SCENIC_IMAGE}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={200}
        accessibilityLabel="Himalayan mountain scenery"
      />
      <View style={[styles.overlay, { backgroundColor: Colors.overlay }]} />
      <View style={[styles.content, { paddingTop: insets.top + Spacing.md }]}>
        <View style={[styles.topRow, { top: insets.top }]} pointerEvents="box-none">
          {showLogo ? <BrandLogo width={110} height={34} /> : <View />}
          {onNotificationPress ? (
            <Pressable
              onPress={onNotificationPress}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              hitSlop={8}
              style={({ pressed }) => pressed && styles.pressed}>
              <AppIcon name="bell" size={20} color={Colors.textOnDark} />
            </Pressable>
          ) : (
            <AppIcon name="bell" size={20} color={Colors.textOnDark} />
          )}
        </View>
        {title ? (
          <AppText variant="display" color="textOnDark">
            {title}
          </AppText>
        ) : null}
        {subtitle ? (
          <AppText variant="body" color="textOnDark" style={styles.subtitle}>
            {subtitle}
          </AppText>
        ) : null}
        {children}
        {showSearch ? (
          <SearchBar
            placeholder={searchPlaceholder}
            editable={!onSearchPress}
            onPress={onSearchPress}
            value={searchValue}
            onChangeText={onSearchChangeText}
            autoFocus={searchAutoFocus}
            accessibilityLabel="Search destinations"
            containerStyle={styles.search}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
    gap: Spacing.xs,
    justifyContent: 'flex-end',
  },
  topRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  subtitle: {
    opacity: 0.9,
  },
  search: {
    marginTop: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
  },
  pressed: {
    opacity: 0.7,
  },
});
