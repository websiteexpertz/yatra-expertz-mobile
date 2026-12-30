import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Colors, Spacing } from '@/constants/theme';

export type ListSectionProps = {
  title: string;
  /** String list, or a custom renderer for structured items. */
  items?: string[];
  children?: ReactNode;
  emptyText?: string;
};

/** Generic labelled section — inclusions, exclusions, carry list, notes. */
export function ListSection({ title, items, children, emptyText }: ListSectionProps) {
  const hasItems = items && items.length > 0;
  if (!hasItems && !children && !emptyText) return null;
  return (
    <View style={styles.section}>
      <AppText variant="sectionHeading">{title}</AppText>
      {hasItems ? (
        <View style={styles.list}>
          {items.map((item, i) => (
            <View key={i} style={styles.row}>
              <AppText style={styles.bullet}>•</AppText>
              <AppText variant="bodySecondary" color="textSecondary" style={styles.text}>
                {item}
              </AppText>
            </View>
          ))}
        </View>
      ) : children ? (
        children
      ) : (
        <AppText variant="bodySecondary" color="textMuted">
          {emptyText}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  list: { gap: Spacing.xs },
  row: { flexDirection: 'row', gap: Spacing.xs },
  bullet: { color: Colors.primary, fontWeight: '700' },
  text: { flex: 1 },
});
