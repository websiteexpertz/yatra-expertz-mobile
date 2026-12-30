import { Image } from 'expo-image';
import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { HomeOffer } from '@/types/home';
import { Colors, Radius, ScreenPadding, Spacing } from '@/constants/theme';

export type SpecialOffersProps = {
  offers: HomeOffer[];
};

/** Renders nothing when there are no active offers. */
export function SpecialOffers({ offers }: SpecialOffersProps) {
  if (offers.length === 0) return null;

  return (
    <View>
      <SectionHeader title="Special Offers" />
      <View style={styles.listWrap}>
        <FlatList
          data={offers}
          keyExtractor={(o) => o.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push('/offers' as never)}
              accessibilityRole="button"
              accessibilityLabel={`Offer: ${item.title}`}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              {item.image ? (
                <Image source={item.image} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
              ) : (
                <View style={[StyleSheet.absoluteFill, styles.fallback]} />
              )}
              <View style={styles.scrim} />
              {item.badge ? (
                <View style={styles.badge}>
                  <AppText variant="caption" color="primary" style={styles.badgeText}>
                    {item.badge}
                  </AppText>
                </View>
              ) : null}
              <View style={styles.textWrap}>
                <AppText variant="cardTitle" color="textOnDark" numberOfLines={1}>
                  {item.title}
                </AppText>
                {item.description ? (
                  <AppText variant="caption" color="textOnDark" numberOfLines={2} style={styles.desc}>
                    {item.description}
                  </AppText>
                ) : null}
              </View>
            </Pressable>
          )}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  listWrap: {
    marginHorizontal: -ScreenPadding,
    marginTop: Spacing.md,
  },
  listContent: {
    paddingHorizontal: ScreenPadding,
  },
  card: {
    width: 260,
    height: 120,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.primary,
    justifyContent: 'flex-end',
  },
  fallback: {
    backgroundColor: Colors.primary,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(7, 59, 117, 0.4)',
  },
  badge: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  badgeText: {
    fontWeight: '700',
  },
  textWrap: {
    padding: Spacing.md,
    gap: 2,
  },
  desc: {
    opacity: 0.9,
  },
  pressed: {
    opacity: 0.9,
  },
});
