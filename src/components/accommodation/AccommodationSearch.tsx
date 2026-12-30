import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { DateRangePicker } from '@/components/accommodation/DateRangePicker';
import { fetchLocationSuggestions } from '@/services/accommodationApi';
import type { LocationSuggestion, StaySearchParams } from '@/types/accommodation';
import { formatDisplayDate, nightsBetween } from '@/utils/dates';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type AccommodationSearchProps = {
  kind: 'hotel' | 'homestay' | 'luxury';
  initial?: Partial<StaySearchParams>;
  /** When true, renders compact fields for embedding on listing headers. */
  compact?: boolean;
  onSearch: (params: StaySearchParams) => void;
};

const MAX_ADULTS = 16;
const MAX_CHILDREN = 12;
const MAX_ROOMS = 8;

/**
 * Stay search form — destination (with suggestions), date range and
 * occupancy. Dates are validated (checkout must be after checkin by at
 * least one night); occupancy is bounded. Search emits StaySearchParams.
 */
export function AccommodationSearch({ kind, initial, compact = false, onSearch }: AccommodationSearchProps) {
  const [destination, setDestination] = useState(initial?.destination ?? '');
  const [checkIn, setCheckIn] = useState(initial?.checkIn ?? '');
  const [checkOut, setCheckOut] = useState(initial?.checkOut ?? '');
  const [adults, setAdults] = useState(initial?.adults ?? 2);
  const [children, setChildren] = useState(initial?.children ?? 0);
  const [rooms, setRooms] = useState(initial?.rooms ?? 1);
  const [pickerFor, setPickerFor] = useState<'checkIn' | 'checkOut' | null>(null);
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const title = kind === 'hotel' ? 'Hotels' : kind === 'homestay' ? 'Homestays' : 'Luxury Properties';

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (destination.trim().length < 2) {
        setSuggestions([]);
        setShowSuggestions(false);
        return;
      }
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      fetchLocationSuggestions(destination, controller.signal)
        .then(setSuggestions)
        .catch(() => setSuggestions([]));
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [destination]);

  const pickSuggestion = useCallback((s: LocationSuggestion) => {
    setDestination(s.name);
    setShowSuggestions(false);
    setSuggestions([]);
  }, []);

  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;

  const handleSearch = useCallback(() => {
    const params: StaySearchParams = {
      destination: destination.trim() || undefined,
      checkIn: checkIn || undefined,
      checkOut: checkOut || undefined,
      adults,
      children,
      rooms,
    };
    onSearch(params);
  }, [destination, checkIn, checkOut, adults, children, rooms, onSearch]);

  const stepper = (label: string, value: number, set: (n: number) => void, min: number, max: number) => (
    <View style={styles.stepperRow} key={label}>
      <AppText variant="bodySecondary" style={styles.stepperLabel}>{label}</AppText>
      <View style={styles.stepperControls}>
        <Pressable
          onPress={() => set(Math.max(min, value - 1))}
          disabled={value <= min}
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          style={[styles.stepBtn, value <= min && styles.stepBtnDisabled]}>
          <AppIcon name="minus" size={16} color={value <= min ? Colors.textMuted : Colors.primary} />
        </Pressable>
        <AppText variant="body" style={styles.stepperValue}>{value}</AppText>
        <Pressable
          onPress={() => set(Math.min(max, value + 1))}
          disabled={value >= max}
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          style={[styles.stepBtn, value >= max && styles.stepBtnDisabled]}>
          <AppIcon name="plus" size={16} color={value >= max ? Colors.textMuted : Colors.primary} />
        </Pressable>
      </View>
    </View>
  );

  return (
    <AppCard style={styles.card}>
      {!compact ? (
        <AppText variant="sectionHeading" style={styles.title}>
          Find your {title.toLowerCase()}
        </AppText>
      ) : null}

      <View style={styles.field}>
        <AppIcon name="location" size={16} color={Colors.textMuted} />
        <TextInput
          style={styles.input}
          placeholder="Destination or location"
          placeholderTextColor={Colors.textMuted}
          value={destination}
          onChangeText={(t) => {
            setDestination(t);
            setShowSuggestions(true);
          }}
          onFocus={() => setShowSuggestions(true)}
          accessibilityLabel="Destination"
          autoCorrect={false}
        />
        {destination.length > 0 ? (
          <Pressable onPress={() => { setDestination(''); setSuggestions([]); }} accessibilityLabel="Clear destination" hitSlop={8}>
            <AppIcon name="close" size={16} color={Colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {showSuggestions && suggestions.length > 0 ? (
        <View style={styles.suggestionList}>
          <FlatList
            data={suggestions}
            keyExtractor={(s) => s.id}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable style={styles.suggestionRow} onPress={() => pickSuggestion(item)} accessibilityRole="button">
                <AppIcon name="location" size={14} color={Colors.primary} />
                <AppText variant="bodySecondary" style={styles.suggestionText} numberOfLines={1}>
                  {item.name}
                </AppText>
              </Pressable>
            )}
          />
        </View>
      ) : null}

      <View style={styles.row}>
        <Pressable style={styles.dateField} onPress={() => setPickerFor('checkIn')} accessibilityRole="button" accessibilityLabel="Check-in date">
          <AppIcon name="calendar" size={14} color={Colors.textMuted} />
          <View>
            <AppText variant="caption" color="textMuted">Check-in</AppText>
            <AppText variant="bodySecondary" style={styles.dateValue} numberOfLines={1}>
              {checkIn ? formatDisplayDate(checkIn) : 'Add date'}
            </AppText>
          </View>
        </Pressable>
        <Pressable style={styles.dateField} onPress={() => setPickerFor('checkOut')} accessibilityRole="button" accessibilityLabel="Check-out date">
          <AppIcon name="calendar" size={14} color={Colors.textMuted} />
          <View>
            <AppText variant="caption" color="textMuted">Check-out</AppText>
            <AppText variant="bodySecondary" style={styles.dateValue} numberOfLines={1}>
              {checkOut ? formatDisplayDate(checkOut) : 'Add date'}
            </AppText>
          </View>
        </Pressable>
      </View>
      {checkIn && checkOut && nights >= 1 ? (
        <AppText variant="caption" color="textSecondary" style={styles.nightsLabel}>
          {nights} night{nights === 1 ? '' : 's'}
        </AppText>
      ) : null}
      {checkIn && checkOut && nights < 1 ? (
        <AppText variant="caption" color="error" style={styles.nightsLabel}>
          Check-out must be after check-in.
        </AppText>
      ) : null}

      <View style={styles.row}>
        {stepper('Adults', adults, setAdults, 1, MAX_ADULTS)}
        {stepper('Children', children, setChildren, 0, MAX_CHILDREN)}
        {stepper('Rooms', rooms, setRooms, 1, MAX_ROOMS)}
      </View>

      <AppButton title={`Search ${title}`} onPress={handleSearch} fullWidth />

      <DateRangePicker
        visible={pickerFor !== null}
        checkIn={checkIn || undefined}
        checkOut={checkOut || undefined}
        minNights={1}
        onApply={(ci, co) => {
          if (pickerFor === 'checkIn') {
            // Changing check-in clears checkout unless still valid.
            setCheckIn(ci);
            setCheckOut((prev) => (prev && nightsBetween(ci, prev) >= 1 ? prev : ''));
          } else {
            setCheckOut(co);
          }
        }}
        onClose={() => setPickerFor(null)}
      />
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.md },
  title: { marginBottom: Spacing.xs },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    height: 48,
    backgroundColor: Colors.surface,
  },
  input: { flex: 1, fontSize: 15, color: Colors.textPrimary, padding: 0 },
  suggestionList: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    maxHeight: 180,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  suggestionText: { flex: 1 },
  row: { flexDirection: 'row', gap: Spacing.sm },
  dateField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    backgroundColor: Colors.surface,
  },
  dateValue: { fontWeight: '600' },
  nightsLabel: { marginTop: -Spacing.xs },
  stepperRow: { flex: 1, alignItems: 'center', gap: Spacing.xs },
  stepperLabel: { fontWeight: '600' },
  stepperControls: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
  },
  stepBtnDisabled: { opacity: 0.4 },
  stepperValue: { minWidth: 20, textAlign: 'center', fontWeight: '700' },
});
