import { Image } from 'expo-image';
import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import type { HomePackage } from '@/types/home';
import { Colors, Radius, ScreenPadding, Spacing } from '@/constants/theme';

export type FeaturedPackagesProps = {
  packages: HomePackage[];
  loading?: boolean;
};

function PackageCard({ pkg }: { pkg: HomePackage }) {
  return (
    <Pressable
      onPress={() => router.push('/packages' as never)}
      accessibilityRole="button"
      accessibilityLabel={`Package: ${pkg.title}${pkg.destination ? `, ${pkg.destination}` : ''}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.imageWrap}>
        <Image source={pkg.image} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
        {pkg.duration ? (
          <View style={styles.durationChip}>
            <AppIcon name="clock" size={12} color={Colors.textOnPrimary} />
            <AppText variant="caption" color="textOnPrimary" style={styles.durationText}>
              {pkg.duration}
            </AppText>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <AppText variant="cardTitle" numberOfLines={1}>
          {pkg.title}
        </AppText>
        {pkg.destination ? (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {pkg.destination}
          </AppText>
        ) : null}
        <AppText variant="buttonSmall" color="primary">
          Enquire now
        </AppText>
      </View>
    </Pressable>
  );
}

export function FeaturedPackages({ packages, loading }: FeaturedPackagesProps) {
  if (!loading && packages.length === 0) return null;

  return (
    <View>
      <SectionHeader
        title="Featured Packages"
        actionLabel="View All"
        onAction={() => router.push('/packages' as never)}
      />
      <View style={styles.listWrap}>
        {loading ? (
          <View style={styles.skeletonRow}>
            {[0, 1].map((i) => (
              <Skeleton key={i} width={240} height={210} borderRadius={Radius.lg} />
            ))}
          </View>
        ) : (
          <FlatList
            data={packages}
            keyExtractor={(p) => p.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            ItemSeparatorComponent={() => <View style={{ width: Spacing.md }} />}
            renderItem={({ item }) => <PackageCard pkg={item} />}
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
    width: 240,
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
    height: 110,
    backgroundColor: Colors.primaryLight,
  },
  durationChip: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.overlay,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  durationText: {
    fontWeight: '600',
  },
  body: {
    padding: Spacing.md,
    gap: Spacing.xs,
  },
});
