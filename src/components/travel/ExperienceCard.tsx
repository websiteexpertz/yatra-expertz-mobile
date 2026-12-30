import { Image } from 'expo-image';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { experienceCategoryLabel } from '@/services/eventsApi';
import type { DestinationExperience } from '@/types/events';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type ExperienceCardProps = {
  experience: DestinationExperience;
};

function detailRows(exp: DestinationExperience): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (exp.address) rows.push({ label: 'Address', value: exp.address });
  for (const [k, v] of Object.entries(exp.categoryDetails ?? {})) {
    rows.push({ label: k.replace(/_/g, ' '), value: v });
  }
  return rows;
}

/**
 * Destination-experience card with inline expansion. There is no
 * single-experience endpoint upstream, so details expand in place —
 * nothing is fetched or invented.
 */
export function ExperienceCard({ experience: exp }: ExperienceCardProps) {
  const [open, setOpen] = useState(false);
  const mapsUrl = exp.googleMapsUrl && /^https:\/\//i.test(exp.googleMapsUrl) ? exp.googleMapsUrl : null;
  const rows = detailRows(exp);

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Experience: ${exp.title}`}
        style={styles.header}>
        {exp.coverImage ? (
          <Image source={{ uri: exp.coverImage }} style={styles.thumb} contentFit="cover" transition={200} />
        ) : (
          <View style={[styles.thumb, styles.thumbFallback]}>
            <AppIcon name="compass" size={20} color={Colors.primary} />
          </View>
        )}
        <View style={styles.headText}>
          <AppText variant="bodySecondary" color="primary">
            {experienceCategoryLabel(exp.category)}
          </AppText>
          <AppText variant="cardTitle" numberOfLines={2}>
            {exp.title}
          </AppText>
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {[exp.cityName, exp.stateName].filter(Boolean).join(', ') || exp.countryName || ''}
          </AppText>
        </View>
        <AppIcon name="chevronDown" size={16} color={Colors.textMuted} style={open ? styles.chevronUp : undefined} />
      </Pressable>

      {open ? (
        <View style={styles.detail}>
          {exp.shortDescription || exp.detailedDescription ? (
            <AppText variant="bodySecondary" color="textSecondary">
              {exp.detailedDescription ?? exp.shortDescription}
            </AppText>
          ) : null}
          {rows.map((r) => (
            <View key={r.label} style={styles.row}>
              <AppText variant="caption" color="textMuted" style={styles.rowLabel}>
                {r.label}
              </AppText>
              <AppText variant="bodySecondary" color="textPrimary" style={styles.rowValue}>
                {r.value}
              </AppText>
            </View>
          ))}
          {mapsUrl ? (
            <Pressable
              onPress={() => void Linking.openURL(mapsUrl)}
              accessibilityRole="link"
              accessibilityLabel={`Open ${exp.title} in maps`}
              style={styles.mapsLink}>
              <AppIcon name="map" size={14} color={Colors.primary} />
              <AppText variant="buttonSmall" color="primary">
                Open in maps
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
  },
  thumb: { width: 56, height: 56, borderRadius: Radius.md },
  thumbFallback: { backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  headText: { flex: 1, gap: 1 },
  chevronUp: { transform: [{ rotate: '180deg' }] },
  detail: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  row: { flexDirection: 'row', gap: Spacing.sm },
  rowLabel: { width: 90, textTransform: 'capitalize' },
  rowValue: { flex: 1 },
  mapsLink: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginTop: Spacing.xxs },
});
