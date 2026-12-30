import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  FlatList,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useFocusEffect } from 'expo-router';

import { CarouselPagination } from '@/components/home/CarouselPagination';
import { AppText } from '@/components/ui/AppText';
import type { LocationImage } from '@/types/explore';
import { Colors, Radius, Spacing } from '@/constants/theme';

const AUTOPLAY_MS = 4500;
const RESUME_DELAY_MS = 4000;
const DEFAULT_HEIGHT = 300;

export type LocationHeroCarouselProps = {
  images: LocationImage[];
  title?: string;
  subtitle?: string;
  height?: number;
};

/**
 * Scenic hero carousel shared by state, city and destination detail pages.
 * - Auto-advances ~every 4.5s; manual swipe always works.
 * - Pauses while dragging, briefly after release, while the app is
 *   backgrounded, when the screen loses navigation focus, and entirely
 *   under reduced motion. Timer is cleaned up on unmount.
 * - Missing/failed images fall back to a branded placeholder.
 */
export function LocationHeroCarousel({
  images,
  title,
  subtitle,
  height = DEFAULT_HEIGHT,
}: LocationHeroCarouselProps) {
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const listRef = useRef<FlatList<LocationImage>>(null);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<Record<number, boolean>>({});
  const pausedRef = useRef(false);
  const focusedRef = useRef(true);
  const appActiveRef = useRef(AppState.currentState === 'active');
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const slides = images.length > 0 ? images : ([] as LocationImage[]);

  // Pause autoplay when this screen loses navigation focus.
  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      return () => {
        focusedRef.current = false;
      };
    }, [])
  );

  // Autoplay timer
  useEffect(() => {
    if (slides.length < 2 || reducedMotion) return;
    const timer = setInterval(() => {
      if (!pausedRef.current && appActiveRef.current && focusedRef.current) {
        setIndex((i) => {
          const next = (i + 1) % slides.length;
          listRef.current?.scrollToOffset({ offset: next * width, animated: !reducedMotion });
          return next;
        });
      }
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [slides.length, reducedMotion, width]);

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
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    setIndex(Math.max(0, Math.min(next, slides.length - 1)));
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => {
      pausedRef.current = false;
    }, RESUME_DELAY_MS);
  };

  if (slides.length === 0) {
    return (
      <View style={[styles.container, { height }, styles.fallback]}>
        <AppText variant="sectionHeading" color="textOnDark" align="center">
          {title ?? 'Yatra Expertz'}
        </AppText>
      </View>
    );
  }

  return (
    <View style={[styles.container, { height }]}>
      <FlatList
        ref={listRef}
        data={slides}
        keyExtractor={(_, i) => `slide-${i}`}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScrollBeginDrag={handleScrollBeginDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        renderItem={({ item, index: i }) => (
          <View style={{ width }}>
            {item && !failed[i] ? (
              <Image
                source={item}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                transition={200}
                onError={() => setFailed((f) => ({ ...f, [i]: true }))}
              />
            ) : (
              <View style={[StyleSheet.absoluteFill, styles.slideFallback]} />
            )}
          </View>
        )}
      />
      <View style={styles.scrim} pointerEvents="none" />
      {title || subtitle ? (
        <View style={styles.captionWrap} pointerEvents="none">
          {title ? (
            <AppText variant="pageTitle" color="textOnDark" numberOfLines={2}>
              {title}
            </AppText>
          ) : null}
          {subtitle ? (
            <AppText variant="body" color="textOnDark" numberOfLines={2} style={styles.subtitle}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {slides.length > 1 ? (
        <View style={styles.pagination} pointerEvents="none">
          <CarouselPagination count={slides.length} index={index} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: Colors.primary,
    borderBottomLeftRadius: Radius.xl,
    borderBottomRightRadius: Radius.xl,
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  slideFallback: {
    backgroundColor: Colors.primary,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(7, 59, 117, 0.35)',
  },
  captionWrap: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    bottom: Spacing.lg,
    gap: Spacing.xxs,
  },
  subtitle: {
    opacity: 0.9,
  },
  pagination: {
    position: 'absolute',
    right: Spacing.lg,
    bottom: Spacing.lg + 44,
  },
});
