import { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet } from 'react-native';

import { AppCard } from '@/components/ui/AppCard';
import { AppText } from '@/components/ui/AppText';
import { LoadingState } from '@/components/ui/LoadingState';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { fetchAboutContent, type AboutItem } from '@/services/profileApi';
import { SUPPORT_CONTACT } from '@/constants/profile';
import { Spacing } from '@/constants/theme';

/**
 * About Yatra Expertz — renders official about content published via the
 * public /api/about feed (same source as the website), with an honest empty
 * state when nothing is published. No invented company details.
 */
export default function AboutScreen() {
  const [items, setItems] = useState<AboutItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    void fetchAboutContent()
      .then((list) => {
        if (alive) setItems(list);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const openSupport = useCallback(() => {
    void Linking.openURL(`mailto:${SUPPORT_CONTACT.email}?subject=Yatra%20Expertz%20app`).catch(() => undefined);
  }, []);

  return (
    <ScreenContainer scroll>
      <PageHeader title="About Yatra Expertz" subtitle="Who we are and how to reach us" showBack />
      {loading ? (
        <LoadingState label="Loading…" />
      ) : items.length === 0 ? (
        <AppCard padding="lg" style={styles.card}>
          <AppText variant="cardTitle">Yatra Expertz</AppText>
          <AppText variant="bodySecondary" color="textSecondary">
            Yatra Expertz helps travellers discover and book stays, cabs, buses, trains, packages and
            more across India. For the latest company information, visit our website.
          </AppText>
        </AppCard>
      ) : (
        items.map((item) => (
          <AppCard key={item.id} padding="lg" style={styles.card}>
            {item.title ? <AppText variant="cardTitle">{item.title}</AppText> : null}
            <AppText variant="bodySecondary" color="textSecondary">
              {item.content}
            </AppText>
          </AppCard>
        ))
      )}

      <AppCard padding="lg" style={styles.card}>
        <AppText variant="cardTitle">Customer support</AppText>
        <AppText variant="bodySecondary" color="textSecondary">
          {SUPPORT_CONTACT.email} · {SUPPORT_CONTACT.hours}
        </AppText>
        <AppText variant="bodySecondary" color="primary" onPress={openSupport} style={styles.link}>
          Email support
        </AppText>
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  link: {
    marginTop: Spacing.xs,
  },
});
