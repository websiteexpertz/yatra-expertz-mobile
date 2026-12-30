import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { PropertySummary } from '@/types/accommodation';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type PropertyPoliciesProps = {
  property: PropertySummary;
};

function PolicyRow({ icon, label, value }: { icon: 'clock' | 'shield' | 'info' | 'users'; label: string; value?: string }) {
  if (!value) return null;
  return (
    <View style={styles.row}>
      <AppIcon name={icon} size={15} color={Colors.primary} />
      <View style={styles.rowBody}>
        <AppText variant="caption" color="textMuted">{label}</AppText>
        <AppText variant="bodySecondary">{value}</AppText>
      </View>
    </View>
  );
}

/** Verified policies only — missing fields are hidden, never invented. */
export function PropertyPolicies({ property }: PropertyPoliciesProps) {
  const description = property.description;
  const hasPolicies =
    property.checkInTime ||
    property.checkOutTime ||
    property.maxGuests ||
    property.hostName;
  if (!description && !hasPolicies) return null;
  return (
    <View style={styles.wrap}>
      <SectionHeader title="About & Policies" />
      {description ? <AppText variant="bodySecondary" style={styles.description}>{description}</AppText> : null}
      <View style={styles.card}>
        {property.checkInTime ? <PolicyRow icon="clock" label="Check-in" value={property.checkInTime} /> : null}
        {property.checkOutTime ? <PolicyRow icon="clock" label="Check-out" value={property.checkOutTime} /> : null}
        {property.maxGuests ? <PolicyRow icon="users" label="Max guests" value={`Up to ${property.maxGuests}`} /> : null}
        {property.hostName ? <PolicyRow icon="info" label="Hosted by" value={property.hostName} /> : null}
        {property.isFixture ? (
          <AppText variant="caption" color="warning" style={styles.fixtureNote}>
            Fixture data — not a real property.
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

export type PropertyLocationProps = {
  property: PropertySummary;
};

/** Address + city/state + Open in Maps (Apple/Google via geo: link). */
export function PropertyLocation({ property }: PropertyLocationProps) {
  const address = [property.address, property.city, property.state].filter(Boolean).join(', ');
  const display = property.location || address;
  if (!display) return null;
  const openMaps = () => {
    const query = encodeURIComponent(display);
    void Linking.openURL(`https://maps.google.com/?q=${query}`).catch(() => {});
  };
  return (
    <View style={styles.wrap}>
      <SectionHeader title="Location" />
      <View style={styles.card}>
        <View style={styles.row}>
          <AppIcon name="location" size={16} color={Colors.primary} />
          <AppText variant="bodySecondary" style={styles.addressText}>{display}</AppText>
        </View>
        <Pressable onPress={openMaps} accessibilityRole="button" accessibilityLabel="Open in Maps" style={styles.mapsBtn}>
          <AppIcon name="map" size={15} color={Colors.primary} />
          <AppText variant="buttonSmall" color="primary">Open in Maps</AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  description: { lineHeight: 21 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  rowBody: { flex: 1, gap: 2 },
  fixtureNote: { marginTop: Spacing.xs },
  addressText: { flex: 1, lineHeight: 20 },
  mapsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    alignSelf: 'flex-start',
    paddingVertical: Spacing.xs,
  },
});
