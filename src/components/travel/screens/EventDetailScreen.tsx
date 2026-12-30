import { Image } from 'expo-image';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppText } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { TravelGate } from '@/components/travel/TravelGate';
import { EVENTS_API_ENABLED, eventStatus, fetchEvent } from '@/services/eventsApi';
import type { TravelEvent } from '@/types/events';
import { formatINR } from '@/utils/transportForm';
import { Colors, Spacing } from '@/constants/theme';
import { useEffect, useState } from 'react';

const STATUS_LABEL = { upcoming: 'Upcoming', ongoing: 'Happening now', past: 'Past event' } as const;

function fmtDate(iso?: string): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Read-only event detail — registration is external-only and optional. */
export function EventDetailScreen({ id }: { id: string }) {
  const [event, setEvent] = useState<TravelEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!EVENTS_API_ENABLED) return;
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) setError(null);
    });
    fetchEvent(id, controller.signal)
      .then((e) => {
        if (!e) setError('This event is no longer listed.');
        else setEvent(e);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Could not load this event.');
      });
    return () => controller.abort();
  }, [id, reloadKey]);

  const images = event?.gallery?.length ? event.gallery : event?.profileImage ? [event.profileImage] : [];
  const regUrl = event?.registrationUrl && /^https:\/\//i.test(event.registrationUrl) ? event.registrationUrl : null;
  const status = event ? eventStatus(event) : 'upcoming';

  return (
    <TravelGate enabled={EVENTS_API_ENABLED} moduleLabel="Events & experiences">
      <ScreenContainer scroll={false} padded={false} edges={['left', 'right']}>
        <PageHeader title={event?.name ?? 'Event'} showBack />
        {error ? (
          <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : !event ? (
          <LoadingState label="Loading event…" />
        ) : (
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {images.length ? (
              <Image source={{ uri: images[0] }} style={styles.hero} contentFit="cover" transition={200} />
            ) : (
              <View style={[styles.hero, styles.heroFallback]} />
            )}
            <View style={styles.head}>
              <AppText variant="caption" color="primary">
                {STATUS_LABEL[status]}
                {event.category ? ` · ${event.category}` : ''}
              </AppText>
              <AppText variant="pageTitle">{event.name}</AppText>
              <View style={styles.metaRow}>
                {fmtDate(event.startDate) ? (
                  <AppText variant="bodySecondary" color="textSecondary">
                    {fmtDate(event.startDate)}
                    {event.endDate && fmtDate(event.endDate) !== fmtDate(event.startDate)
                      ? ` – ${fmtDate(event.endDate)}`
                      : ''}
                  </AppText>
                ) : null}
                {(event.city ?? event.location) ? (
                  <AppText variant="bodySecondary" color="textSecondary">
                    {event.city ?? event.location}
                  </AppText>
                ) : null}
                {event.organizer ? (
                  <AppText variant="bodySecondary" color="textSecondary">
                    Organised by {event.organizer}
                  </AppText>
                ) : null}
              </View>
              {event.ticketPrice != null ? (
                <AppText variant="cardTitle" color="primary">
                  {event.ticketPrice === 0 ? 'Free entry' : `${formatINR(event.ticketPrice)} per ticket`}
                </AppText>
              ) : null}
            </View>

            {event.description ? (
              <AppCard style={styles.card}>
                <AppText variant="bodySecondary" color="textSecondary">
                  {event.description}
                </AppText>
              </AppCard>
            ) : null}

            {event.locations && event.locations.length > 1 ? (
              <AppCard style={styles.card}>
                <AppText variant="cardTitle">Venues</AppText>
                {event.locations.map((l, i) => (
                  <AppText key={i} variant="bodySecondary" color="textSecondary">
                    • {[l.city, l.state].filter(Boolean).join(', ')}
                  </AppText>
                ))}
              </AppCard>
            ) : null}

            {regUrl ? (
              <AppButton title="Register on organiser website" onPress={() => void Linking.openURL(regUrl)} fullWidth />
            ) : (
              <AppText variant="caption" color="textMuted" align="center">
                Registration details will be shared by our travel team. This listing is informational only.
              </AppText>
            )}
            <AppText variant="caption" color="textMuted" align="center">
              Yatra Expertz does not sell tickets or process registrations for events.
            </AppText>
          </ScrollView>
        )}
      </ScreenContainer>
    </TravelGate>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: Spacing.huge },
  hero: { width: '100%', height: 200, backgroundColor: Colors.primaryLight },
  heroFallback: {},
  head: { padding: Spacing.lg, gap: Spacing.xs },
  metaRow: { gap: 2 },
  card: { marginHorizontal: Spacing.lg, marginBottom: Spacing.md, gap: Spacing.xs },
});
