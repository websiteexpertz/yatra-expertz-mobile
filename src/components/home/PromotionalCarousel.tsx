import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import {
  AppState,
  FlatList,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { AppText } from '@/components/ui/AppText';
import { CarouselPagination } from '@/components/home/CarouselPagination';
import type { HomeBanner } from '@/types/home';
import { Colors, Radius, ScreenPadding, Spacing } from '@/constants/theme';

const AUTOPLAY_MS = 4500;
const RESUME_DELAY_MS = 4000;

export type PromotionalCarouselProps = {
  banners: HomeBanner[];
  onCtaPress?: (banner: HomeBanner) => void;
};

/**
 * Auto-advancing promotional banner carousel.
 * - Manual swipe always works.
 * - Autoplay pauses while dragging, for RESUME_DELAY_MS after release,
 *   while the app is backgrounded, and entirely under reduced motion.
 * - Timer is cleaned up on unmount.
 */
export function PromotionalCarousel({ banners, onCtaPress }: PromotionalCarouselProps) {
  const { width } = useWindowDimensions();
  const slideWidth = width - ScreenPadding * 2;
  const pitch = slideWidth + Spacing.md;
  const reducedMotion = useReducedMotion();
  const listRef = useRef<FlatList<HomeBanner>>(null);
  const [index, setIndex] = useState(0);
  const pausedRef = useRef(false);
  const appActiveRef = useRef(AppState.currentState === 'active');
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Autoplay timer
  useEffect(() => {
    if (banners.length < 2 || reducedMotion) return;
    const timer = setInterval(() => {
      if (!pausedRef.current && appActiveRef.current) {
        setIndex((i) => {
          const next = (i + 1) % banners.length;
          listRef.current?.scrollToOffset({ offset: next * pitch, animated: !reducedMotion });
          return next;
        });
      }
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [banners.length, reducedMotion, pitch]);

  // AppState: pause autoplay while backgrounded/inactive
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      appActiveRef.current = state === 'active';
    });
    return () => sub.remove();
  }, []);

  // Cleanup resume timer
  useEffect(
    () => () => {
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    },
    []
  );

  const handleScrollBeginDrag = () => {
    pausedRef.current = true;
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
  };

  const handleMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / pitch);
    setIndex(Math.max(0, Math.min(next, banners.length - 1)));
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => {
      pausedRef.current = false;
    }, RESUME_DELAY_MS);
  };

  if (banners.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <FlatList
        ref={listRef}
        data={banners}
        keyExtractor={(b) => b.id}
        horizontal
        pagingEnabled={false}
        showsHorizontalScrollIndicator={false}
        snapToInterval={pitch}
        snapToAlignment="start"
        decelerationRate="fast"
        contentContainerStyle={styles.listContent}
        onScrollBeginDrag={handleScrollBeginDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        renderItem={({ item }) => (
          <View style={{ width: slideWidth }}>
            <Pressable
              onPress={onCtaPress ? () => onCtaPress(item) : undefined}
              disabled={!onCtaPress}
              accessibilityRole={onCtaPress ? 'button' : 'image'}
              accessibilityLabel={`${item.title}${item.subtitle ? `. ${item.subtitle}` : ''}`}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              <Image
                source={item.image}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                transition={200}
              />
              <View style={styles.scrim} />
              <View style={styles.textWrap}>
                <AppText variant="cardTitle" color="textOnDark" numberOfLines={2}>
                  {item.title}
                </AppText>
                {item.subtitle ? (
                  <AppText variant="caption" color="textOnDark" numberOfLines={2} style={styles.subtitle}>
                    {item.subtitle}
                  </AppText>
                ) : null}
                {item.ctaLabel ? (
                  <View style={styles.cta}>
                    <AppText variant="buttonSmall" color="primary">
                      {item.ctaLabel}
                    </AppText>
                  </View>
                ) : null}
              </View>
            </Pressable>
          </View>
        )}
        ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
      />
      {banners.length > 1 ? (
        <View style={styles.pagination} pointerEvents="none">
          <CarouselPagination count={banners.length} index={index} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: -ScreenPadding,
  },
  listContent: {
    paddingHorizontal: ScreenPadding,
  },
  card: {
    height: 168,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceMuted,
    justifyContent: 'flex-end',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(7, 59, 117, 0.45)',
  },
  textWrap: {
    padding: Spacing.lg,
    gap: Spacing.xxs,
  },
  subtitle: {
    opacity: 0.9,
  },
  cta: {
    alignSelf: 'flex-start',
    marginTop: Spacing.xs,
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xxs + 1,
  },
  pagination: {
    position: 'absolute',
    right: Spacing.lg,
    bottom: Spacing.md,
  },
  pressed: {
    opacity: 0.9,
  },
});
