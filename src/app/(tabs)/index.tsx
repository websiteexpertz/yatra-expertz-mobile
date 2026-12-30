import { router } from 'expo-router';
import { Alert, RefreshControl, StyleSheet, View } from 'react-native';

import { HomeSupportCard } from '@/components/home/HomeSupportCard';
import { PopularDestinations } from '@/components/home/PopularDestinations';
import { PromotionalCarousel } from '@/components/home/PromotionalCarousel';
import { RecommendedStays } from '@/components/home/RecommendedStays';
import { FeaturedPackages } from '@/components/home/FeaturedPackages';
import { SpecialOffers } from '@/components/home/SpecialOffers';
import { LiveOffersRail, LivePackagesRail } from '@/components/travel/LiveTravelRails';
import { TravelServiceGrid } from '@/components/home/TravelServiceGrid';
import { ScenicHeader } from '@/components/layout/ScenicHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppText } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { useHomeData } from '@/hooks/useHomeData';
import { isOffersApiEnabled, isPackagesApiEnabled } from '@/config/environment';
import type { HomeBanner } from '@/types/home';
import { Colors, Spacing } from '@/constants/theme';

const TAGLINE = 'Har Yatra Banaye Yadgaar';

export default function HomeScreen() {
  const { data, status, refreshing, refresh } = useHomeData();
  const loading = status === 'loading';

  const handleSearch = () => {
    // Search contract: Explore tab accepts discovery in Phase 6.
    router.push('/explore?focus=search');
  };

  const handleNotifications = () => {
    // Push notifications arrive in Phase 15 — honest temporary state.
    Alert.alert('Notifications', 'Push notifications are coming in a future update.');
  };

  const handleBannerCta = (_banner: HomeBanner) => {
    router.push('/explore');
  };

  const handleService = (serviceId: string) => {
    // Phase 8: accommodation services route to their real modules.
    if (serviceId === 'hotels' || serviceId === 'homestays') {
      router.push(`/${serviceId}`);
      return;
    }
    // Phase 9: transportation modules.
    if (serviceId === 'flights' || serviceId === 'buses' || serviceId === 'cabs' || serviceId === 'trains') {
      router.push(`/${serviceId}` as never);
      return;
    }
    // Phase 10: holiday packages route to the real module.
    if (serviceId === 'packages') {
      router.push('/packages' as never);
      return;
    }
    router.push(`/service/${serviceId}`);
  };

  return (
    <ScreenContainer
      scroll
      padded={false}
      edges={['left', 'right']}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.primary} />
      }>
      <ScenicHeader
        subtitle={TAGLINE}
        showLogo
        showSearch
        searchPlaceholder="Where do you want to go?"
        onSearchPress={handleSearch}
        onNotificationPress={handleNotifications}
        height={190}
      />

      <View style={styles.body}>
        {status === 'error' ? (
          <ErrorState
            title="Couldn't load home content"
            message="Check your connection and try again."
            onRetry={refresh}
          />
        ) : (
          <>
            <PromotionalCarousel banners={data.banners} onCtaPress={handleBannerCta} />

            <View style={styles.section}>
              <AppText variant="sectionHeading">Where will you go next?</AppText>
              <TravelServiceGrid onServicePress={handleService} />
            </View>

            <View style={styles.section}>
              <PopularDestinations destinations={data.destinations} loading={loading} />
            </View>

            <View style={styles.section}>
              <RecommendedStays stays={data.stays} loading={loading} />
            </View>

            <View style={styles.section}>
              {isPackagesApiEnabled() ? (
                <LivePackagesRail />
              ) : (
                <FeaturedPackages packages={data.packages} loading={loading} />
              )}
            </View>

            <View style={styles.section}>
              {isOffersApiEnabled() ? <LiveOffersRail /> : <SpecialOffers offers={data.offers} />}
            </View>

            <View style={styles.section}>
              <HomeSupportCard />
            </View>
          </>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  body: {
    padding: Spacing.lg,
    gap: Spacing.xl,
    paddingBottom: Spacing.huge,
  },
  section: {
    gap: Spacing.sm,
  },
});
