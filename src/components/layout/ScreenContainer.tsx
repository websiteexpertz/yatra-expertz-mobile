import { ScrollView, StyleSheet, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { Colors, ScreenPadding, Spacing } from '@/constants/theme';

export type ScreenContainerProps = {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: Edge[];
  backgroundColor?: string;
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement;
  scrollViewProps?: Omit<ScrollViewProps, 'children' | 'contentContainerStyle' | 'style' | 'refreshControl'>;
  style?: StyleProp<ViewStyle>;
};

/**
 * Standard screen wrapper: safe-area aware, optional scroll, consistent
 * background and horizontal padding. Tab screens get extra bottom padding so
 * content never sits under the tab bar.
 */
export function ScreenContainer({
  children,
  scroll = true,
  padded = true,
  edges = ['top', 'left', 'right'],
  backgroundColor = Colors.background,
  contentContainerStyle,
  refreshControl,
  scrollViewProps,
  style,
}: ScreenContainerProps) {
  const inner = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.scrollContent,
        padded && styles.padded,
        { paddingBottom: Spacing.xxl },
        contentContainerStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
      {...scrollViewProps}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, padded && styles.padded, contentContainerStyle]}>{children}</View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor }, style]} edges={edges}>
      <View style={[styles.flex, { backgroundColor }]}>{inner}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  padded: {
    paddingHorizontal: ScreenPadding,
  },
});
