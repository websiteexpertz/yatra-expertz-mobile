import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Spacing } from '@/constants/theme';

export type LocationOverviewProps = {
  title: string;
  subtitle?: string;
  description?: string;
};

const COLLAPSED_LINES = 4;

/** Location name, context line and expandable description. */
export function LocationOverview({ title, subtitle, description }: LocationOverviewProps) {
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);

  return (
    <View style={styles.wrap}>
      <AppText variant="sectionHeading">{title}</AppText>
      {subtitle ? (
        <AppText variant="bodySecondary" color="textSecondary">
          {subtitle}
        </AppText>
      ) : null}
      {description ? (
        <>
          <AppText
            variant="body"
            color="textPrimary"
            numberOfLines={expanded ? undefined : COLLAPSED_LINES}
            onTextLayout={(e) => {
              if (!expanded && e.nativeEvent.lines.length > COLLAPSED_LINES) setCanExpand(true);
            }}>
            {description}
          </AppText>
          {canExpand || expanded ? (
            <Pressable
              onPress={() => setExpanded((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel={expanded ? 'Read less' : 'Read more'}
              hitSlop={8}
              style={styles.toggle}>
              <AppText variant="buttonSmall" color="primary">
                {expanded ? 'Read Less' : 'Read More'}
              </AppText>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.xs,
  },
  toggle: {
    alignSelf: 'flex-start',
    paddingVertical: Spacing.xxs,
  },
});
