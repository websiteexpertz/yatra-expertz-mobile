import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { TABS } from '@/constants/navigation';
import { Colors, Layout, Spacing } from '@/constants/theme';

export type AppTabBarProps = {
  state: { index: number; routes: { key: string; name: string }[] };
  onTabPress: (routeName: string) => void;
};

/**
 * Fixed white bottom tab bar matching the approved design: five equal items,
 * blue active icon/label, subtle top border, safe-area aware.
 */
export function AppTabBar({ state, onTabPress }: AppTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        { paddingBottom: Math.max(insets.bottom, Spacing.sm) },
      ]}>
      {state.routes.map((route, index) => {
        const tab = TABS.find((t) => t.name === route.name);
        const focused = state.index === index;
        if (!tab) return null;
        const color = focused ? Colors.primary : Colors.textMuted;

        return (
          <Pressable
            key={route.key}
            onPress={() => onTabPress(route.name)}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.title}
            style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}>
            <AppIcon name={tab.icon} size={22} color={color} />
            <AppText
              variant="navLabel"
              color={focused ? 'primary' : 'textMuted'}
              numberOfLines={1}
              style={focused ? styles.labelActive : undefined}>
              {tab.tabBarLabel}
            </AppText>
            {focused ? <View style={styles.indicator} /> : <View style={styles.indicatorSpacer} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: Layout.tabBarHeight,
  },
  itemPressed: {
    opacity: 0.7,
  },
  labelActive: {
    fontWeight: '600',
  },
  indicator: {
    width: 18,
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.primary,
    marginTop: 1,
  },
  indicatorSpacer: {
    height: 4,
  },
});
