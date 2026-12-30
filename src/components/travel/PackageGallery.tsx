import { Image } from 'expo-image';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type PackageGalleryProps = {
  images: string[];
  title: string;
};

/**
 * Paged package image gallery with an optional full-screen viewer.
 * Missing images show a neutral placeholder; counts are always honest.
 */
export function PackageGallery({ images, title }: PackageGalleryProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  if (!images.length) {
    return (
      <View style={[styles.wrap, styles.empty]} accessibilityLabel={`No photos for ${title}`}>
        <AppIcon name="map" size={28} color={Colors.textMuted} />
      </View>
    );
  }

  return (
    <View>
      <Pressable
        onPress={() => setViewerIndex(0)}
        accessibilityRole="imagebutton"
        accessibilityLabel={`Photo gallery for ${title}, ${images.length} photos`}
        style={styles.wrap}>
        <FlatList
          data={images}
          keyExtractor={(uri, i) => `${uri}-${i}`}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => (
            <Image
              source={{ uri: item }}
              style={{ width, height: 240 }}
              contentFit="cover"
              transition={200}
              accessibilityLabel={`${title} photo ${images.indexOf(item) + 1}`}
            />
          )}
        />
        {images.length > 1 ? (
          <View style={styles.counter}>
            <AppText variant="caption" color="textOnPrimary" style={styles.counterText}>
              {page + 1}/{images.length}
            </AppText>
          </View>
        ) : null}
      </Pressable>

      <Modal visible={viewerIndex !== null} transparent animationType="fade" onRequestClose={() => setViewerIndex(null)}>
        <View style={styles.viewer}>
          <View style={[styles.viewerHeader, { paddingTop: insets.top + Spacing.sm }]}>
            <Pressable
              onPress={() => setViewerIndex(null)}
              accessibilityRole="button"
              accessibilityLabel="Close photo viewer"
              style={styles.viewerClose}>
              <AppIcon name="close" size={20} color={Colors.textOnPrimary} />
            </Pressable>
            <AppText variant="bodySecondary" color="textOnPrimary">
              {viewerIndex !== null ? `${viewerIndex + 1} / ${images.length}` : ''}
            </AppText>
          </View>
          {viewerIndex !== null ? (
            <FlatList
              data={images}
              keyExtractor={(uri, i) => `v-${uri}-${i}`}
              horizontal
              pagingEnabled
              initialScrollIndex={viewerIndex}
              getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
              showsHorizontalScrollIndicator={false}
              renderItem={({ item }) => (
                <Image source={{ uri: item }} style={{ width, flex: 1 }} contentFit="contain" />
              )}
            />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 240,
    backgroundColor: Colors.primaryLight,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  counter: {
    position: 'absolute',
    bottom: Spacing.sm,
    right: Spacing.sm,
    backgroundColor: Colors.overlay,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  counterText: { fontWeight: '600' },
  viewer: {
    flex: 1,
    backgroundColor: '#000',
  },
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  viewerClose: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    backgroundColor: Colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
