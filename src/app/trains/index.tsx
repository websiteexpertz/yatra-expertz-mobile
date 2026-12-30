import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { InfoBanner } from '@/components/transport/SegmentedChoice';
import { LocationSuggestField, type LocationSuggestion } from '@/components/transport/LocationSuggestField';
import { TransportDateField } from '@/components/transport/TransportDateField';
import { TransportGate } from '@/components/transport/TransportGate';
import { TRANSPORT_CAPABILITIES } from '@/constants/transportCapabilities';
import {
  fetchRailwayCapabilities,
  fetchTrainLiveStatus,
  fetchTrainSchedule,
  searchRailwayStations,
  searchTrainsBetweenStations,
  TransportApiError,
} from '@/services/transportApi';
import type { RailwayCapabilities, RailwaySchedule, RailwayStation, RailwayTrainSummary } from '@/types/transport';
import { formatDisplayDate } from '@/utils/dates';
import { isFutureOrToday } from '@/utils/transportForm';
import { Colors, Radius, Spacing } from '@/constants/theme';

type Step = 'search' | 'results' | 'schedule';

function stationSuggestions(stations: RailwayStation[]) {
  return stations.map((s): LocationSuggestion => ({
    id: s.code,
    label: s.name,
    detail: [s.code, s.city].filter(Boolean).join(' · '),
  }));
}

async function stationFetcher(query: string): Promise<LocationSuggestion[]> {
  const stations = await searchRailwayStations(query);
  return stationSuggestions(stations);
}

/** Map a picked suggestion label back to a station via a fresh lookup. */
async function resolveStation(label: string): Promise<RailwayStation | null> {
  const stations = await searchRailwayStations(label);
  return stations.find((s) => s.name.toLowerCase() === label.toLowerCase()) ?? stations[0] ?? null;
}

export default function TrainsScreen() {
  const capability = TRANSPORT_CAPABILITIES.train;
  const [step, setStep] = useState<Step>('search');
  const [caps, setCaps] = useState<RailwayCapabilities | null>(null);
  const [capsChecked, setCapsChecked] = useState(false);

  const [fromLabel, setFromLabel] = useState('');
  const [toLabel, setToLabel] = useState('');
  const [fromCode, setFromCode] = useState('');
  const [toCode, setToCode] = useState('');
  const [date, setDate] = useState('');

  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<RailwayTrainSummary[]>([]);

  const [schedule, setSchedule] = useState<RailwaySchedule | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);

  const ensureCaps = useCallback(async () => {
    if (capsChecked) return caps;
    const c = await fetchRailwayCapabilities();
    setCaps(c);
    setCapsChecked(true);
    return c;
  }, [caps, capsChecked]);

  const pickStation = async (which: 'from' | 'to', suggestion: LocationSuggestion) => {
    const station = await resolveStation(suggestion.label).catch(() => null);
    if (!station) return;
    if (which === 'from') {
      setFromLabel(suggestion.label);
      setFromCode(station.code);
    } else {
      setToLabel(suggestion.label);
      setToCode(station.code);
    }
  };

  const handleSearch = async () => {
    setSearchError(null);
    if (!fromCode || !toCode) {
      setSearchError('Select both origin and destination stations from the suggestions.');
      return;
    }
    if (fromCode === toCode) {
      setSearchError('Origin and destination stations must be different.');
      return;
    }
    if (!isFutureOrToday(date)) {
      setSearchError('Select a valid journey date (today or later).');
      return;
    }
    setSearching(true);
    try {
      const capsNow = await ensureCaps();
      if (capsNow && !capsNow.dataset.datasetEnabled) {
        setSearchError('The train timetable dataset is not enabled on this server.');
        return;
      }
      const result = await searchTrainsBetweenStations(fromCode, toCode, date);
      setResults(result.trains);
      setStep('results');
    } catch (e) {
      setSearchError(
        e instanceof TransportApiError
          ? e.message
          : 'Train search is temporarily unavailable. Please try again.'
      );
    } finally {
      setSearching(false);
    }
  };

  const openSchedule = async (train: RailwayTrainSummary) => {
    setScheduleLoading(true);
    setScheduleError(null);
    setSchedule(null);
    setLiveStatus(null);
    try {
      const s = await fetchTrainSchedule(train.trainNumber, date);
      setSchedule(s);
      setStep('schedule');
    } catch (e) {
      setScheduleError(e instanceof TransportApiError ? e.message : 'Could not load the schedule.');
    } finally {
      setScheduleLoading(false);
    }
  };

  const checkLiveStatus = async () => {
    if (!schedule?.trainNumber) return;
    setLiveLoading(true);
    setLiveStatus(null);
    try {
      await fetchTrainLiveStatus(schedule.trainNumber);
      setLiveStatus('Live status is available.');
    } catch (e) {
      setLiveStatus(
        e instanceof TransportApiError && e.status === 503
          ? 'Live running status is not available yet — please check the official railway portal or contact our travel desk.'
          : 'Live status is temporarily unavailable.'
      );
    } finally {
      setLiveLoading(false);
    }
  };

  const renderSearch = () => (
    <>
      <AppCard style={styles.card}>
        <AppText variant="cardTitle">Find scheduled trains</AppText>
        <LocationSuggestField
          label="From station"
          required
          icon="location"
          value={fromLabel}
          onChangeText={(v) => {
            setFromLabel(v);
            setFromCode('');
          }}
          onSelect={(s) => void pickStation('from', s)}
          fetchSuggestions={stationFetcher}
          placeholder="e.g. New Delhi"
        />
        {fromCode ? (
          <AppText variant="caption" color="textMuted">
            Station code: {fromCode}
          </AppText>
        ) : null}
        <LocationSuggestField
          label="To station"
          required
          icon="map"
          value={toLabel}
          onChangeText={(v) => {
            setToLabel(v);
            setToCode('');
          }}
          onSelect={(s) => void pickStation('to', s)}
          fetchSuggestions={stationFetcher}
          placeholder="e.g. Jaipur"
        />
        {toCode ? (
          <AppText variant="caption" color="textMuted">
            Station code: {toCode}
          </AppText>
        ) : null}
        <TransportDateField
          label="Journey date"
          required
          value={date}
          onChange={setDate}
        />
        {searchError ? (
          <AppText variant="bodySecondary" color="error">
            {searchError}
          </AppText>
        ) : null}
      </AppCard>
      <InfoBanner
        icon="info"
        title="Timetable information only"
        message={
          caps?.dataset.dataVersion
            ? `Schedules come from the ${caps.dataset.dataVersion} development test timetable dataset — synthetic test data, not live railway information. Live tracking and booking are not available in this app.`
            : 'Schedules come from the imported timetable dataset — synthetic development test data, not live railway information. Live tracking and booking are not available in this app.'
        }
      />
      <AppButton title="Search trains" onPress={handleSearch} loading={searching} disabled={searching} fullWidth />
    </>
  );

  const renderResults = () => (
    <>
      <AppText variant="bodySecondary" color="textSecondary">
        {fromLabel} → {toLabel} · {formatDisplayDate(date)}
      </AppText>
      {results.length === 0 ? (
        <EmptyState
          icon="trains"
          title="No trains found"
          message="No scheduled trains were found for this station pair and date in the current dataset."
        />
      ) : (
        results.map((train) => (
          <Pressable
            key={train.trainNumber}
            accessibilityRole="button"
            onPress={() => void openSchedule(train)}
            style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
            <AppCard style={styles.trainCard}>
              <View style={styles.trainRow}>
                <View style={styles.trainIcon}>
                  <AppIcon name="trains" size={20} color={Colors.primary} />
                </View>
                <View style={styles.trainText}>
                  <AppText variant="cardTitle">
                    {train.trainName ?? `Train ${train.trainNumber}`}
                  </AppText>
                  <AppText variant="caption" color="textMuted">
                    #{train.trainNumber}
                    {train.dataType ? ' · Scheduled timetable' : ''}
                    {' · test data'}
                  </AppText>
                  <AppText variant="bodySecondary">
                    {train.departureTime ?? '—'} → {train.arrivalTime ?? '—'}
                    {train.duration ? ` · ${train.duration}` : ''}
                  </AppText>
                  {train.classes && train.classes.length > 0 ? (
                    <AppText variant="caption" color="textSecondary">
                      Classes: {train.classes.map((c) => c.cls).filter(Boolean).join(', ')}
                    </AppText>
                  ) : null}
                </View>
                <AppIcon name="chevronRight" size={18} color={Colors.textMuted} />
              </View>
            </AppCard>
          </Pressable>
        ))
      )}
      {scheduleLoading ? <LoadingState label="Loading schedule…" /> : null}
      {scheduleError ? (
        <AppText variant="bodySecondary" color="error">
          {scheduleError}
        </AppText>
      ) : null}
      <AppButton title="New search" variant="outline" onPress={() => { setStep('search'); setResults([]); }} fullWidth />
    </>
  );

  const renderSchedule = () => (
    <>
      {schedule ? (
        <>
          <AppCard style={styles.card}>
            <AppText variant="cardTitle">
              {schedule.trainName ?? `Train ${schedule.trainNumber}`}
            </AppText>
            <AppText variant="caption" color="textMuted">
              #{schedule.trainNumber}
              {schedule.fromStation || schedule.toStation
                ? ` · ${schedule.fromStation ?? '—'} → ${schedule.toStation ?? '—'}`
                : ''}
            </AppText>
            {schedule.runsOnDays ? (
              <AppText variant="caption" color="textSecondary">
                Runs on: {schedule.runsOnDays}
              </AppText>
            ) : null}
          </AppCard>
          <AppText variant="sectionHeading">Stops</AppText>
          {schedule.stops.map((stop, i) => (
            <View key={`${stop.stationCode ?? 'x'}-${i}`} style={styles.stopRow}>
              <View style={styles.stopDotColumn}>
                <View style={[styles.stopDot, i === 0 && styles.stopDotFirst, i === schedule.stops.length - 1 && styles.stopDotLast]} />
                {i < schedule.stops.length - 1 ? <View style={styles.stopLine} /> : null}
              </View>
              <View style={styles.stopText}>
                <AppText variant="body">
                  {stop.stationName ?? stop.stationCode ?? `Stop ${i + 1}`}
                </AppText>
                <AppText variant="caption" color="textMuted">
                  {stop.stationCode ? `${stop.stationCode} · ` : ''}
                  Arr {stop.arrival ?? '—'} · Dep {stop.departure ?? '—'}
                  {stop.dayOffset ? ` (+${stop.dayOffset}d)` : ''}
                </AppText>
              </View>
            </View>
          ))}
          <InfoBanner
            icon="info"
            title="Synthetic test schedule"
            message="This schedule is generated test data for development — it is not an actual railway timetable. Running status, fare and reservation are not available in this app; contact our travel desk for real bookings."
          />
          <AppButton
            title={liveLoading ? 'Checking…' : 'Check live status'}
            variant="outline"
            onPress={() => void checkLiveStatus()}
            loading={liveLoading}
            disabled={liveLoading}
            fullWidth
          />
          {liveStatus ? (
            <AppText variant="bodySecondary" color="textSecondary" style={styles.liveNote}>
              {liveStatus}
            </AppText>
          ) : null}
        </>
      ) : null}
      <AppButton title="Back to results" variant="outline" onPress={() => setStep('results')} fullWidth />
    </>
  );

  return (
    <TransportGate kindLabel={capability.title}>
      <ScreenContainer scroll>
        <PageHeader title={capability.title} subtitle={capability.summary} showBack />
        <View style={styles.body}>
          {step === 'search' ? renderSearch() : null}
          {step === 'results' ? renderResults() : null}
          {step === 'schedule' ? renderSchedule() : null}
        </View>
      </ScreenContainer>
    </TransportGate>
  );
}

const styles = StyleSheet.create({
  body: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.huge },
  card: { gap: Spacing.md },
  trainCard: { gap: Spacing.xs },
  trainRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  trainIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trainText: { flex: 1, gap: 2 },
  stopRow: { flexDirection: 'row', gap: Spacing.md },
  stopDotColumn: { alignItems: 'center', width: 16 },
  stopDot: {
    width: 10,
    height: 10,
    borderRadius: Radius.pill,
    backgroundColor: Colors.borderStrong,
    marginTop: 5,
  },
  stopDotFirst: { backgroundColor: Colors.primary },
  stopDotLast: { backgroundColor: Colors.primaryDark },
  stopLine: { flex: 1, width: 2, backgroundColor: Colors.border, marginVertical: 2 },
  stopText: { flex: 1, paddingBottom: Spacing.md, gap: 2 },
  liveNote: { textAlign: 'center' },
});
