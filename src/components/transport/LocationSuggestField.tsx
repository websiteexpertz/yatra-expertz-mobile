import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import type { IconName } from '@/constants/icons';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type LocationSuggestion = {
  id: string;
  label: string;
  detail?: string;
};

export type LocationSuggestFieldProps = {
  label: string;
  icon?: IconName;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  /** Debounced suggestion fetcher — return [] to hide the list. */
  fetchSuggestions: (query: string) => Promise<LocationSuggestion[]>;
  onSelect: (suggestion: LocationSuggestion) => void;
  error?: string;
  required?: boolean;
};

const DEBOUNCE_MS = 300;

/** Text field with a debounced suggestion dropdown (stations, cities). */
export function LocationSuggestField({
  label,
  icon = 'location',
  value,
  onChangeText,
  placeholder,
  fetchSuggestions,
  onSelect,
  error,
  required,
}: LocationSuggestFieldProps) {
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = value.trim();
    if (q.length < 2) return;
    debounceRef.current = setTimeout(async () => {
      const seq = ++seqRef.current;
      try {
        const results = await fetchSuggestions(q);
        if (seq === seqRef.current) {
          setSuggestions(results.slice(0, 8));
          setOpen(results.length > 0);
        }
      } catch {
        if (seq === seqRef.current) {
          setSuggestions([]);
          setOpen(false);
        }
      }
    }, DEBOUNCE_MS);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <View>
      <AppInput
        label={label}
        required={required}
        error={error}
        value={value}
        onChangeText={(t) => {
          onChangeText(t);
          if (t.trim().length < 2) {
            setSuggestions([]);
            setOpen(false);
          } else {
            setOpen(true);
          }
        }}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        placeholder={placeholder}
        leadingIcon={icon}
        autoCapitalize="words"
        autoCorrect={false}
      />
      {open && suggestions.length > 0 ? (
        <View style={styles.list}>
          {suggestions.map((s) => (
            <Pressable
              key={s.id}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              onPress={() => {
                onSelect(s);
                setOpen(false);
                setSuggestions([]);
              }}
              accessibilityRole="button">
              <AppIcon name="location" size={16} color={Colors.primary} />
              <View style={styles.rowText}>
                <AppText variant="body">{s.label}</AppText>
                {s.detail ? (
                  <AppText variant="caption" color="textMuted">
                    {s.detail}
                  </AppText>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    marginTop: Spacing.xs,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  rowPressed: { backgroundColor: Colors.primaryLight },
  rowText: { flex: 1 },
});
