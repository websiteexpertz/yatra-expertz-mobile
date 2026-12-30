import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterChip } from '@/components/ui/FilterChip';
import { LoadingState } from '@/components/ui/LoadingState';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { EventCard } from '@/components/travel/EventCard';
import { ExperienceCard } from '@/components/travel/ExperienceCard';
import { TravelGate } from '@/components/travel/TravelGate';
import {
  EVENTS_API_ENABLED,
  fetchEvents,
  fetchExperiences,
  searchTravelLocations,
} from '@/services/eventsApi';
import type { DestinationExperience, ExperiencesResult, TravelEvent } from '@/types/events';
import { Colors, Radius, Spacing } from '@/constants/theme';

type Tab = 'events' | 'experiences';

const EXPERIENCE_CATEGORIES = [
  { value: '', label: 'All' },
  { value: 'things_to_do', label: 'Things to do' },
  { value: 'cafes_restaurants', label: 'Cafés' },
  { value: 'attractions', label: 'Attractions' },
  { value: 'shopping', label: 'Shopping' },
];

/**
 * Events & Experiences module.
 * - Events: verified active listings, informational only (no ticketing).
 * - Experiences: location-scoped published entries from
 *   /api/destination-experiences; unresolvable locations show an honest
 *   empty state.
 */
export function EventsScreen() {
  const [tab, setTab] = useState<Tab>('events');

  // --- Events ---
  const [events, setEvents] = useState<TravelEvent[] | null>(null);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [eventsReload, setEventsReload] = useState(0);

  useEffect(() => {
    if (!EVENTS_API_ENABLED || tab !== 'events') return;
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) setEventsError(null);
    });
    fetchEvents(50, controller.signal)
      .then(setEvents)
      .catch((e) => {
        if (!controller.signal.aborted) {
          setEvents([]);
          setEventsError(e instanceof Error ? e.message : 'Could not load events.');
        }
      });
    return () => controller.abort();
  }, [eventsReload, tab]);

  const sortedEvents = useMemo(
    () =>
      (events ?? []).slice().sort((a, b) => {
        const sa = a.startDate ? Date.parse(a.startDate) : Infinity;
        const sb = b.startDate ? Date.parse(b.startDate) : Infinity;
        return sa - sb;
      }),
    [events]
  );

  // --- Experiences ---
  const [location, setLocation] = useState('');
  const [locationSuggestions, setLocationSuggestions] = useState<{ id: string; label: string; detail?: string }[]>([]);
  const [category, setCategory] = useState('');
  const [expResult, setExpResult] = useState<ExperiencesResult | null>(null);
  const [expLoading, setExpLoading] = useState(false);
  const [expError, setExpError] = useState<string | null>(null);
  const [expSearched, setExpSearched] = useState(false);

  useEffect(() => {
    if (tab !== 'experiences') return;
    const q = location.trim();
    if (q.length < 2) {
      void Promise.resolve().then(() => setLocationSuggestions([]));
      return;
    }
    const controller = new AbortController();
    const t = setTimeout(() => {
      searchTravelLocations(q, controller.signal)
        .then(setLocationSuggestions)
        .catch(() => setLocationSuggestions([]));
    }, 300);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [location, tab]);

  const runExperienceSearch = useCallback(async () => {
    if (!location.trim()) return;
    setExpLoading(true);
    setExpError(null);
    setExpSearched(true);
    try {
      setExpResult(await fetchExperiences(location, category || undefined));
    } catch (e) {
      setExpResult(null);
      setExpError(e instanceof Error ? e.message : 'Could not load experiences.');
    } finally {
      setExpLoading(false);
    }
  }, [location, category]);

  const renderExperience = useCallback(
    ({ item }: { item: DestinationExperience }) => (
      <View style={styles.item}>
        <ExperienceCard experience={item} />
      </View>
    ),
    []
  );

  const eventsHeader = useMemo(
    () => (
      <View style={styles.header}>
        <AppText variant="bodySecondary" color="textSecondary">
          Events are listed for information only — Yatra Expertz does not sell tickets or handle registrations.
        </AppText>
      </View>
    ),
    []
  );

  const experiencesHeader = useMemo(
    () => (
      <View style={styles.header}>
        <AppInput
          label="Destination"
          value={location}
          onChangeText={setLocation}
          placeholder="e.g. Jaipur, Rajasthan"
          leadingIcon="location"
          autoCapitalize="words"
        />
        {locationSuggestions.length > 0 ? (
          <View style={styles.suggestions}>
            {locationSuggestions.map((s) => (
              <PressableRow
                key={s.id}
                label={s.detail ? `${s.label} — ${s.detail}` : s.label}
                onPress={() => {
                  setLocation(s.label);
                  setLocationSuggestions([]);
                }}
              />
            ))}
          </View>
        ) : null}
        <View style={styles.chips}>
          {EXPERIENCE_CATEGORIES.map((c) => (
            <FilterChip key={c.value} label={c.label} selected={category === c.value} onPress={() => setCategory(c.value)} />
          ))}
        </View>
        <AppButton title="Find experiences" onPress={() => void runExperienceSearch()} loading={expLoading} disabled={expLoading || !location.trim()} fullWidth />
        {expResult?.resolved ? (
          <AppText variant="caption" color="textSecondary">
            Showing {expResult.entries.length} experience{expResult.entries.length === 1 ? '' : 's'} for {expResult.resolved.label}
            {expResult.resolved.destinationLevel === 'state' ? ' (state)' : ''}.
          </AppText>
        ) : null}
      </View>
    ),
    [location, locationSuggestions, category, expLoading, expResult, runExperienceSearch]
  );

  return (
    <TravelGate enabled={EVENTS_API_ENABLED} moduleLabel="Events & experiences">
      <ScreenContainer scroll={false} padded={false} edges={['left', 'right']}>
        <PageHeader title="Events & Experiences" subtitle="Discover local events and things to do" showBack />
        <View style={styles.tabs}>
          <FilterChip label="Events" selected={tab === 'events'} onPress={() => setTab('events')} />
          <FilterChip label="Experiences" selected={tab === 'experiences'} onPress={() => setTab('experiences')} />
        </View>

        {tab === 'events' ? (
          events === null && !eventsError ? (
            <LoadingState label="Loading events…" />
          ) : eventsError ? (
            <ErrorState message={eventsError} onRetry={() => setEventsReload((k) => k + 1)} />
          ) : (
            <FlatList
              data={sortedEvents}
              keyExtractor={(e) => e.id}
              renderItem={({ item }) => (
                <View style={styles.item}>
                  <EventCard event={item} />
                </View>
              )}
              ListHeaderComponent={eventsHeader}
              ListEmptyComponent={
                <EmptyState icon="ticket" title="No events listed" message="No active events are published right now." />
              }
              contentContainerStyle={styles.list}
              showsVerticalScrollIndicator={false}
            />
          )
        ) : expLoading && !expResult ? (
          <LoadingState label="Finding experiences…" />
        ) : expError ? (
          <ErrorState message={expError} onRetry={() => void runExperienceSearch()} />
        ) : !expSearched ? (
          <ScrollView contentContainerStyle={styles.list}>
            {experiencesHeader}
            <EmptyState
              icon="compass"
              title="Explore a destination"
              message="Enter a city or state to see published experiences, cafés, attractions and shopping spots."
            />
          </ScrollView>
        ) : (
          <FlatList
            data={expResult?.entries ?? []}
            keyExtractor={(e) => e.id}
            renderItem={renderExperience}
            ListHeaderComponent={experiencesHeader}
            ListEmptyComponent={
              <EmptyState
                icon="searchOff"
                title="No experiences found"
                message={
                  expResult && !expResult.resolved
                    ? `We couldn't match "${location}" to a destination. Try "City, State".`
                    : 'No published experiences for this destination yet.'
                }
              />
            }
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          />
        )}
      </ScreenContainer>
    </TravelGate>
  );
}

function PressableRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.suggestionRow}>
      <AppText variant="bodySecondary" color="primary">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  list: { padding: Spacing.lg, paddingTop: Spacing.sm, gap: Spacing.md, paddingBottom: Spacing.huge },
  header: { gap: Spacing.md, marginBottom: Spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  item: {},
  suggestions: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: -Spacing.sm,
  },
  suggestionRow: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
});
