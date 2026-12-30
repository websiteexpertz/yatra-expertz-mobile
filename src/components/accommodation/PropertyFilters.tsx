import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { FilterChip } from '@/components/ui/FilterChip';
import type { PropertyFilters, PropertySummary, SortOption } from '@/types/accommodation';
import { collectAmenities } from '@/services/accommodationApi';
import { Colors, Radius, Spacing } from '@/constants/theme';

const SORT_OPTIONS: { key: SortOption; label: string }[] = [
  { key: 'recommended', label: 'Recommended' },
  { key: 'price_asc', label: 'Price: Low to High' },
  { key: 'price_desc', label: 'Price: High to Low' },
  { key: 'rating', label: 'Top Rated' },
];

const RATING_OPTIONS = [
  { label: 'Any rating', value: undefined as number | undefined },
  { label: '4.0+', value: 4 },
  { label: '4.5+', value: 4.5 },
];

export type PropertySortSheetProps = {
  visible: boolean;
  sort: SortOption;
  onSelect: (sort: SortOption) => void;
  onClose: () => void;
};

export function PropertySortSheet({ visible, sort, onSelect, onClose }: PropertySortSheetProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <AppText variant="sectionHeading">Sort by</AppText>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close sort options" hitSlop={8}>
              <AppIcon name="close" size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>
          {SORT_OPTIONS.map((o) => (
            <Pressable
              key={o.key}
              onPress={() => { onSelect(o.key); onClose(); }}
              accessibilityRole="button"
              accessibilityState={{ selected: sort === o.key }}
              style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
              <AppText variant="body" style={sort === o.key ? styles.optionActive : undefined}>{o.label}</AppText>
              {sort === o.key ? <AppIcon name="check" size={16} color={Colors.primary} /> : null}
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

export type PropertyFiltersSheetProps = {
  visible: boolean;
  properties: PropertySummary[];
  filters: PropertyFilters;
  onApply: (filters: PropertyFilters) => void;
  onClose: () => void;
};

/** Filter sheet — only facets that exist in the current result set.
 *  The body mounts only while visible so draft state always starts from
 *  the applied filters (no effect-driven reset). */
export function PropertyFiltersSheet(props: PropertyFiltersSheetProps) {
  const { visible, onClose } = props;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {visible ? <FiltersSheetBody {...props} /> : null}
    </Modal>
  );
}

function FiltersSheetBody({ properties, filters, onApply, onClose }: PropertyFiltersSheetProps) {
  const [draft, setDraft] = useState<PropertyFilters>(filters);
  const amenities = collectAmenities(properties);
  const prices = properties.map((p) => p.price).filter((n) => n > 0);
  const maxPrice = prices.length ? Math.max(...prices) : 0;

  const toggleAmenity = (a: string) =>
    setDraft((d) => ({
      ...d,
      amenities: d.amenities.includes(a) ? d.amenities.filter((x) => x !== a) : [...d.amenities, a],
    }));

  const activeCount =
    draft.amenities.length +
    (draft.minPrice !== undefined || draft.maxPrice !== undefined ? 1 : 0) +
    (draft.minRating !== undefined ? 1 : 0);

  return (
    <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <AppText variant="sectionHeading">Filters{activeCount ? ` (${activeCount})` : ''}</AppText>
            <View style={styles.headerActions}>
              <Pressable onPress={() => setDraft({ amenities: [] })} accessibilityRole="button" accessibilityLabel="Clear all filters">
                <AppText variant="buttonSmall" color="primary">Clear all</AppText>
              </Pressable>
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close filters" hitSlop={8}>
                <AppIcon name="close" size={20} color={Colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            {maxPrice > 0 ? (
              <View style={styles.section}>
                <AppText variant="cardTitle" style={styles.sectionTitle}>Max price / night</AppText>
                <View style={styles.chipWrap}>
                  {[
                    { label: 'Any', value: undefined as number | undefined },
                    { label: '₹5,000', value: 5000 },
                    { label: '₹10,000', value: 10000 },
                    { label: `≤ ${Math.round(maxPrice).toLocaleString('en-IN')}`, value: maxPrice },
                  ].map((o) => (
                    <FilterChip
                      key={o.label}
                      label={o.label}
                      selected={draft.maxPrice === o.value}
                      onPress={() => setDraft((d) => ({ ...d, maxPrice: o.value }))}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            <View style={styles.section}>
              <AppText variant="cardTitle" style={styles.sectionTitle}>Guest rating</AppText>
              <View style={styles.chipWrap}>
                {RATING_OPTIONS.map((o) => (
                  <FilterChip
                    key={o.label}
                    label={o.label}
                    selected={draft.minRating === o.value}
                    onPress={() => setDraft((d) => ({ ...d, minRating: o.value }))}
                  />
                ))}
              </View>
            </View>

            {amenities.length > 0 ? (
              <View style={styles.section}>
                <AppText variant="cardTitle" style={styles.sectionTitle}>Amenities</AppText>
                <View style={styles.chipWrap}>
                  {amenities.map((a) => (
                    <FilterChip
                      key={a}
                      label={a}
                      selected={draft.amenities.includes(a)}
                      onPress={() => toggleAmenity(a)}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <AppButton title="Apply filters" fullWidth onPress={() => { onApply(draft); onClose(); }} />
          </View>
        </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.lg,
    maxHeight: '85%',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: Spacing.md },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  scroll: { flexGrow: 0 },
  section: { marginBottom: Spacing.lg },
  sectionTitle: { marginBottom: Spacing.sm },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  optionActive: { color: Colors.primary, fontWeight: '600' },
  pressed: { opacity: 0.7 },
  footer: { marginTop: Spacing.md },
});
