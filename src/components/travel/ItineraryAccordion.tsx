import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import type { TravelPackage } from '@/types/packages';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type ItineraryAccordionProps = {
  itinerary: NonNullable<TravelPackage['itinerary']>;
};

function dayLabel(day: { day?: number; title?: string }): string {
  if (day.day != null) return `Day ${day.day}${day.title ? ` — ${day.title}` : ''}`;
  return day.title ?? 'Day';
}

/** Read-only day-by-day itinerary renderer (no booking controls). */
export function ItineraryAccordion({ itinerary }: ItineraryAccordionProps) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <View style={styles.list}>
      {itinerary.map((day, i) => {
        const expanded = open === i;
        return (
          <View key={i} style={styles.item}>
            <Pressable
              onPress={() => setOpen(expanded ? null : i)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel={`${dayLabel(day)}${day.destination ? `, ${day.destination}` : ''}`}
              style={styles.header}>
              <View style={styles.dot} />
              <AppText variant="body" style={styles.title}>
                {dayLabel(day)}
              </AppText>
              {day.destination ? (
                <AppText variant="caption" color="textMuted">
                  {day.destination}
                </AppText>
              ) : null}
              <AppIcon
                name="chevronDown"
                size={16}
                color={Colors.textMuted}
                style={expanded ? styles.chevronUp : undefined}
              />
            </Pressable>
            {expanded ? (
              <AppText variant="bodySecondary" color="textSecondary" style={styles.body}>
                {day.description || 'Details to be confirmed by our travel team.'}
              </AppText>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.sm },
  item: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
  },
  title: { flex: 1 },
  chevronUp: { transform: [{ rotate: '180deg' }] },
  body: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    paddingLeft: Spacing.lg,
  },
});
