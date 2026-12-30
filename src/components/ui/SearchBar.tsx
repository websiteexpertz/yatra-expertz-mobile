import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Shadows, Spacing } from '@/constants/theme';

export type SearchBarProps = {
  placeholder?: string;
  value?: string;
  onChangeText?: (text: string) => void;
  onPress?: () => void;
  editable?: boolean;
  autoFocus?: boolean;
  accessibilityLabel?: string;
  containerStyle?: object;
};

export function SearchBar({
  placeholder = 'Search destinations, hotels, flights…',
  value,
  onChangeText,
  onPress,
  editable = true,
  autoFocus = false,
  accessibilityLabel = 'Search',
  containerStyle,
}: SearchBarProps) {
  if (!editable || onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="search"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.container, pressed && styles.pressed, containerStyle]}>
        <AppIcon name="search" size={18} color={Colors.textMuted} />
        <AppText variant="body" color="textMuted" numberOfLines={1} style={styles.placeholder}>
          {placeholder}
        </AppText>
      </Pressable>
    );
  }

  return (
    <View style={[styles.container, styles.editable, containerStyle]}>
      <AppIcon name="search" size={18} color={Colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.textMuted}
        autoFocus={autoFocus}
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel={accessibilityLabel}
        style={styles.input}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText?.('')}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={8}>
          <AppIcon name="close" size={16} color={Colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: 46,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  editable: {
    // TextInput needs a flex row child to size correctly.
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: Colors.textPrimary,
    paddingVertical: 0,
  },
  placeholder: {
    flex: 1,
  },
  pressed: {
    opacity: 0.85,
  },
});
