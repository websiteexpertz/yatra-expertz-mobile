import { Image } from 'expo-image';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type PropertyGalleryProps = {
  /** Remote URLs or bundled asset refs (fixtures). */
  images: (string | number)[];
  name: string;
  /** Rendered height in px. */
  height?: number;
};

/**
 * Swipeable property gallery with pagination dots and a full-screen viewer.
 * Honest fallback when no verified image exists.
 */
export function PropertyGallery({ images, name, height = 260 }: PropertyGalleryProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const list = images.filter(Boolean);

  if (list.length === 0) {
    return (
      <View style={[styles.fallback, { height }]} accessibilityLabel={`No photos for ${name}`}>
        <AppIcon name="hotels" size={36} color={Colors.textMuted} />
        <AppText variant="caption" color="textMuted">No photos available</AppText>
      </View>
    );
  }

  return (
    <View>
      <FlatList
        data={list}
        keyExtractor={(_, i) => `img-${i}`}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <Pressable onPress={() => setFullscreen(true)} accessibilityRole="imagebutton" accessibilityLabel={`${name} photo`}>
            <Image source={typeof item === 'string' ? { uri: item } : item} style={{ width, height }} contentFit="cover" transition={200} />
          </Pressable>
        )}
      />
      <View style={styles.dots} pointerEvents="none">
        {list.map((_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>
      <Pressable
        style={[styles.countChip, { top: insets.top + Spacing.sm }]}
        onPress={() => setFullscreen(true)}
        accessibilityRole="button"
        accessibilityLabel={`View all ${list.length} photos`}>
        <AppIcon name="eye" size={13} color={Colors.textOnPrimary} />
        <AppText variant="caption" color="textOnPrimary" style={styles.countText}>
          {list.length}
        </AppText>
      </Pressable>

      <Modal visible={fullscreen} transparent animationType="fade" onRequestClose={() => setFullscreen(false)}>
        <View style={styles.fullBackdrop}>
          <FlatList
            data={list}
            keyExtractor={(_, i) => `full-${i}`}
            horizontal
            pagingEnabled
            initialScrollIndex={Math.min(index, list.length - 1)}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => (
              <Image source={typeof item === 'string' ? { uri: item } : item} style={{ width, height: '100%' }} contentFit="contain" />
            )}
          />
          <Pressable
            style={[styles.closeBtn, { top: insets.top + Spacing.sm }]}
            onPress={() => setFullscreen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close photos">
            <AppIcon name="close" size={20} color={Colors.textOnPrimary} />
          </Pressable>
          <View style={[styles.fullCounter, { bottom: insets.bottom + Spacing.lg }]}>
            <AppText variant="caption" color="textOnPrimary">
              {index + 1} / {list.length}
            </AppText>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  dots: {
    position: 'absolute',
    bottom: Spacing.sm,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.overlayLight },
  dotActive: { backgroundColor: Colors.surface, width: 16 },
  countChip: {
    position: 'absolute',
    right: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.overlay,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  countText: { fontWeight: '600' },
  fullBackdrop: { flex: 1, backgroundColor: '#000' },
  closeBtn: {
    position: 'absolute',
    right: Spacing.lg,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullCounter: { position: 'absolute', alignSelf: 'center' },
});
