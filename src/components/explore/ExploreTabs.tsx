import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import type { ExploreTab } from '@/types/explore';
import { Colors, Radius, Spacing } from '@/constants/theme';

export const EXPLORE_TABS: { id: ExploreTab; label: string }[] = [
  { id: 'states', label: 'States' },
  { id: 'cities', label: 'Cities' },
  { id: 'destinations', label: 'Destinations' },
];

export type ExploreTabsProps = {
  selected: ExploreTab;
  onSelect: (tab: ExploreTab) => void;
};

/**
 * Internal Explore filter tabs — equal-width segmented control.
 * These are content filters, NOT bottom-navigation tabs.
 */
export function ExploreTabs({ selected, onSelect }: ExploreTabsProps) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {EXPLORE_TABS.map((tab) => {
        const active = tab.id === selected;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onSelect(tab.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${tab.label} tab`}
            style={({ pressed }) => [
              styles.tab,
              active ? styles.tabActive : styles.tabIdle,
              pressed && styles.pressed,
            ]}>
            <AppText
              variant="buttonSmall"
              color={active ? 'textOnPrimary' : 'textPrimary'}
              align="center">
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.pill,
    padding: Spacing.xxs,
  },
  tab: {
    flex: 1,
    height: 38,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    backgroundColor: Colors.primary,
  },
  tabIdle: {
    backgroundColor: 'transparent',
  },
  pressed: {
    opacity: 0.85,
  },
});
