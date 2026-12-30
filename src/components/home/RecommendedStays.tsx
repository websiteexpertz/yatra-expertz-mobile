import { Image } from 'expo-image';
import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import type { HomeStay } from '@/types/home';
import { Colors, Radius, ScreenPadding, Spacing } from '@/constants/theme';

export type RecommendedStaysProps = {
  stays: HomeStay[];
  loading?: boolean;
};

function StayCard({ stay }: { stay: HomeStay }) {
  return (
    <Pressable
      onPress={() =>
        router.push(
          stay.kind === 'hotel' ? '/hotels' : stay.kind === 'homestay' ? '/homestays' : '/luxury'
        )
      }
      accessibilityRole="button"
      accessibilityLabel={`${stay.kind === 'hotel' ? 'Hotel' : 'Homestay'}: ${stay.name}, ${stay.location}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.imageWrap}>
        <Image source={stay.image} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        <View style={styles.kindChip}>
          <AppText variant="caption" color="primary" style={styles.kindChipText}>
            {stay.kind === 'hotel' ? 'Hotel' : 'Homestay'}
          </AppText>
        </View>
      </View>
      <View style={styles.body}>
        <AppText variant="cardTitle" numberOfLines={1}>
          {stay.name}
        </AppText>
        <View style={styles.locationRow}>
          <AppIcon name="location" size={13} color={Colors.textMuted} />
          <AppText variant="caption" color="textSecondary" numberOfLines={1} style={styles.locationText}>
            {stay.location}
          </AppText>
        </View>
        <AppText variant="buttonSmall" color="primary">
          View details
        </AppText>
      </View>
    </Pressable>
  );
}

export function RecommendedStays({ stays, loading }: RecommendedStaysProps) {
  return (
    <View>
      <SectionHeader title="Recommended Stays" />
      <View style={styles.listWrap}>
        {loading ? (
          <View style={styles.skeletonRow}>
            {[0, 1].map((i) => (
              <Skeleton key={i} width={230} height={220} borderRadius={Radius.lg} />
            ))}
          </View>
        ) : stays.length === 0 ? (
          <AppText variant="bodySecondary" color="textSecondary">
            No stays to show right now.
          </AppText>
        ) : (
          <FlatList
            data={stays}
            keyExtractor={(s) => s.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
            renderItem={({ item }) => <StayCard stay={item} />}
          />
        )}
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
  skeletonRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: ScreenPadding,
  },
  card: {
    width: 230,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.85,
  },
  imageWrap: {
    height: 120,
    backgroundColor: Colors.primaryLight,
  },
  kindChip: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  kindChipText: {
    fontWeight: '600',
  },
  body: {
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xxs,
  },
  locationText: {
    flex: 1,
  },
});
