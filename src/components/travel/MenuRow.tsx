import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { AppDivider } from '@/components/ui/AppDivider';
import type { IconName } from '@/constants/icons';
import { Colors, Spacing } from '@/constants/theme';

export type MenuRowProps = {
  icon: IconName;
  title: string;
  description?: string;
  onPress?: () => void;
  showChevron?: boolean;
  showDivider?: boolean;
  destructive?: boolean;
  disabled?: boolean;
};

export function MenuRow({
  icon,
  title,
  description,
  onPress,
  showChevron = true,
  showDivider = true,
  destructive = false,
  disabled = false,
}: MenuRowProps) {
  const tint = destructive ? Colors.error : Colors.primary;

  return (
    <View>
      <Pressable
        onPress={onPress}
        disabled={disabled || !onPress}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ disabled: disabled || !onPress }}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.iconWrap}>
          <AppIcon name={icon} size={20} color={tint} />
        </View>
        <View style={styles.textWrap}>
          <AppText variant="body" color={destructive ? 'error' : 'textPrimary'}>
            {title}
          </AppText>
          {description ? (
            <AppText variant="caption" color="textSecondary" numberOfLines={2}>
              {description}
            </AppText>
          ) : null}
        </View>
        {showChevron && onPress ? (
          <AppIcon name="chevronRight" size={18} color={Colors.textMuted} />
        ) : null}
      </Pressable>
      {showDivider ? <AppDivider style={styles.divider} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 1,
  },
  pressed: {
    opacity: 0.7,
  },
  divider: {
    marginVertical: 0,
    marginLeft: 48,
  },
});
