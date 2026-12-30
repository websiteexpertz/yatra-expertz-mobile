import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import type { IconName } from '@/constants/icons';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';

export type ServiceTileProps = {
  label: string;
  icon: IconName;
  onPress?: () => void;
};

/** Compact blue-icon service tile used in the Home 4x2 service grid. */
export function ServiceTile({ label, icon, onPress }: ServiceTileProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
      <View style={styles.iconWrap}>
        <AppIcon name={icon} size={24} color={Colors.primary} />
      </View>
      <AppText variant="caption" color="textPrimary" align="center" numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
  },
  iconWrap: {
    width: Layout.iconTileSize,
    height: Layout.iconTileSize,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
