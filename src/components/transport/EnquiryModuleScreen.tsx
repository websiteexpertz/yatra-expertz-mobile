import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { CounterField } from '@/components/transport/CounterField';
import { TransportDateField } from '@/components/transport/TransportDateField';
import { InfoBanner, SegmentedChoice, ConsentToggle } from '@/components/transport/SegmentedChoice';
import { LocationSuggestField, type LocationSuggestion } from '@/components/transport/LocationSuggestField';
import { TransportGate } from '@/components/transport/TransportGate';
import { TRANSPORT_CAPABILITIES } from '@/constants/transportCapabilities';
import { useAuth } from '@/context/AuthContext';
import { useTransportDraft, EMPTY_ENQUIRY_CONTACT } from '@/context/TransportDraftContext';
import { fetchLocationSuggestions, submitTransportEnquiry, TransportApiError } from '@/services/transportApi';
import type { BusEnquiryDraft, EnquiryContact, FlightEnquiryDraft } from '@/types/transport';
import { isFutureOrToday, newClientRequestId, validateEnquiryContact } from '@/utils/transportForm';
import { Spacing } from '@/constants/theme';

type EnquiryKind = 'flight' | 'bus';

type FlightForm = {
  tripType: 'oneway' | 'round';
  from: string;
  to: string;
  departureDate: string;
  returnDate: string;
  travelClass: 'economy' | 'premium-economy' | 'business' | 'first';
  adults: number;
  children: number;
  infants: number;
  preferredAirline: string;
  mealPreference: string;
  message: string;
};

type BusForm = {
  tripType: 'oneway' | 'round';
  from: string;
  to: string;
  departureDate: string;
  returnDate: string;
  busType: string;
  passengers: number;
  preferredOperator: string;
  message: string;
};

const DEFAULT_FLIGHT: FlightForm = {
  tripType: 'oneway',
  from: '',
  to: '',
  departureDate: '',
  returnDate: '',
  travelClass: 'economy',
  adults: 1,
  children: 0,
  infants: 0,
  preferredAirline: '',
  mealPreference: '',
  message: '',
};

const DEFAULT_BUS: BusForm = {
  tripType: 'oneway',
  from: '',
  to: '',
  departureDate: '',
  returnDate: '',
  busType: 'any',
  passengers: 1,
  preferredOperator: '',
  message: '',
};

export function EnquiryModuleScreen({ kind }: { kind: EnquiryKind }) {
  const capability = TRANSPORT_CAPABILITIES[kind];
  const { user } = useAuth();
  const { flightDraft, busDraft, setFlightDraft, setBusDraft, setLastEnquiry } = useTransportDraft();

  const [flightForm, setFlightForm] = useState<FlightForm>(() => ({
    ...DEFAULT_FLIGHT,
    ...(flightDraft as Partial<FlightForm> | null),
  }));
  const [busForm, setBusForm] = useState<BusForm>(() => ({
    ...DEFAULT_BUS,
    ...(busDraft as Partial<BusForm> | null),
  }));

  const [contact, setContact] = useState<EnquiryContact>(() => ({
    ...EMPTY_ENQUIRY_CONTACT,
    fullName: user?.name ?? '',
    email: user?.email ?? '',
    mobile: user?.mobile ?? '',
  }));
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef<string>(newClientRequestId(`p9-${kind}`));

  const form = kind === 'flight' ? flightForm : busForm;

  const patchForm = (patch: Partial<FlightForm & BusForm>) => {
    const next = { ...(kind === 'flight' ? flightForm : busForm), ...patch };
    if (kind === 'flight') {
      setFlightForm(next as FlightForm);
      setFlightDraft(next as FlightEnquiryDraft);
    } else {
      setBusForm(next as BusForm);
      setBusDraft(next as BusEnquiryDraft);
    }
  };

  // Prefill contact once per account without clobbering user edits.
  const prefilledFor = useRef<string | null>(null);
  useEffect(() => {
    const key = `${user?.id ?? ''}:${user?.email ?? ''}`;
    if (!user || prefilledFor.current === key) return;
    prefilledFor.current = key;
    setContact((c) => ({
      fullName: c.fullName || user.name || '',
      email: c.email || user.email || '',
      mobile: c.mobile || user.mobile || '',
    }));
  }, [user]);

  const suggestions = useMemo(
    () => (q: string) =>
      fetchLocationSuggestions(q).then((list) =>
        list.map((s): LocationSuggestion => ({ id: s.id, label: s.label, detail: s.detail }))
      ),
    []
  );

  const validate = (): string | null => {
    if (!form.from.trim()) return 'Enter the origin.';
    if (!form.to.trim()) return 'Enter the destination.';
    if (form.from.trim().toLowerCase() === form.to.trim().toLowerCase()) {
      return 'Origin and destination must be different.';
    }
    if (!isFutureOrToday(form.departureDate)) return 'Select a valid departure date (today or later).';
    if (form.tripType === 'round') {
      if (!isFutureOrToday(form.returnDate)) return 'Select a valid return date.';
      if (form.returnDate < form.departureDate) return 'Return date must be on or after the departure date.';
    }
    const contactError = validateEnquiryContact(contact);
    if (contactError) return contactError;
    if (!consent) return 'Please accept the consent to submit your enquiry.';
    return null;
  };

  const handleSubmit = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const result =
        kind === 'flight'
          ? await submitTransportEnquiry('flight', flightForm as FlightEnquiryDraft, contact, requestIdRef.current)
          : await submitTransportEnquiry('bus', busForm as BusEnquiryDraft, contact, requestIdRef.current);
      setLastEnquiry({ kind, bookingId: result.bookingId });
      setFlightDraft(null);
      setBusDraft(null);
      requestIdRef.current = newClientRequestId(`p9-${kind}`);
      router.push(`/enquiry-success?kind=${kind}&id=${encodeURIComponent(result.bookingId)}` as never);
    } catch (e) {
      if (e instanceof TransportApiError && e.status === 429) {
        setError('Too many enquiries submitted. Please try again later.');
      } else {
        setError(e instanceof Error ? e.message : 'Could not submit your enquiry. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const title = capability.title;

  return (
    <TransportGate kindLabel={title}>
      <ScreenContainer scroll>
        <PageHeader title={title} subtitle={capability.summary} showBack />
        <View style={styles.body}>
          <InfoBanner
            icon="info"
            title="Enquiry, not a booking"
            message="This submits your travel requirements to our team. No ticket, seat or payment is created — we will contact you with verified options."
          />

          <AppCard style={styles.card}>
            <SegmentedChoice
              label="Trip type"
              value={form.tripType}
              onChange={(v) => patchForm({ tripType: v })}
              options={[
                { value: 'oneway', label: 'One way' },
                { value: 'round', label: 'Round trip' },
              ]}
            />
            <LocationSuggestField
              label="From"
              required
              value={form.from}
              onChangeText={(v) => patchForm({ from: v })}
              onSelect={(s: LocationSuggestion) => patchForm({ from: s.label })}
              fetchSuggestions={suggestions}
              placeholder={kind === 'flight' ? 'Departure city' : 'Origin city'}
            />
            <LocationSuggestField
              label="To"
              required
              value={form.to}
              onChangeText={(v) => patchForm({ to: v })}
              onSelect={(s: LocationSuggestion) => patchForm({ to: s.label })}
              fetchSuggestions={suggestions}
              placeholder={kind === 'flight' ? 'Destination city' : 'Destination city'}
            />
            <TransportDateField
              label="Departure date"
              required
              value={form.departureDate}
              onChange={(v) => patchForm({ departureDate: v })}
            />
            {form.tripType === 'round' ? (
              <TransportDateField
                label="Return date"
                required
                value={form.returnDate}
                onChange={(v) => patchForm({ returnDate: v })}
                minDateKey={form.departureDate || undefined}
              />
            ) : null}

            {kind === 'flight' ? (
              <>
                <SegmentedChoice
                  label="Cabin class"
                  value={(form as FlightForm).travelClass}
                  onChange={(v) => patchForm({ travelClass: v })}
                  options={[
                    { value: 'economy', label: 'Economy' },
                    { value: 'premium-economy', label: 'Premium economy' },
                    { value: 'business', label: 'Business' },
                    { value: 'first', label: 'First' },
                  ]}
                />
                <CounterField label="Adults" value={(form as FlightForm).adults} onChange={(v) => patchForm({ adults: v })} min={1} max={9} />
                <CounterField label="Children" value={(form as FlightForm).children} onChange={(v) => patchForm({ children: v })} min={0} max={8} />
                <CounterField label="Infants" value={(form as FlightForm).infants} onChange={(v) => patchForm({ infants: v })} min={0} max={4} />
                <AppInput
                  label="Preferred airline (optional)"
                  value={(form as FlightForm).preferredAirline}
                  onChangeText={(v) => patchForm({ preferredAirline: v })}
                  placeholder="e.g. IndiGo, Air India"
                />
                <SegmentedChoice
                  label="Meal preference (optional)"
                  value={(form as FlightForm).mealPreference || 'any'}
                  onChange={(v) => patchForm({ mealPreference: v === 'any' ? '' : v })}
                  options={[
                    { value: 'any', label: 'Any' },
                    { value: 'veg', label: 'Vegetarian' },
                    { value: 'non-veg', label: 'Non-vegetarian' },
                    { value: 'jain', label: 'Jain' },
                    { value: 'special', label: 'Special' },
                  ]}
                />
              </>
            ) : (
              <>
                <SegmentedChoice
                  label="Bus type"
                  value={(form as BusForm).busType}
                  onChange={(v) => patchForm({ busType: v })}
                  options={[
                    { value: 'any', label: 'Any' },
                    { value: 'ac', label: 'AC' },
                    { value: 'non-ac', label: 'Non-AC' },
                    { value: 'sleeper', label: 'Sleeper' },
                    { value: 'seater', label: 'Seater' },
                    { value: 'volvo', label: 'Volvo' },
                  ]}
                />
                <CounterField label="Passengers" value={(form as BusForm).passengers} onChange={(v) => patchForm({ passengers: v })} min={1} max={20} />
                <AppInput
                  label="Preferred operator (optional)"
                  value={(form as BusForm).preferredOperator}
                  onChangeText={(v) => patchForm({ preferredOperator: v })}
                  placeholder="e.g. UPSRTC, private operators"
                />
              </>
            )}

            <AppInput
              label="Special requirements (optional)"
              value={form.message}
              onChangeText={(v) => patchForm({ message: v })}
              placeholder="Seats, timing, accessibility…"
              multiline
              numberOfLines={3}
              style={styles.multiline}
            />
          </AppCard>

          <AppCard style={styles.card}>
            <AppText variant="cardTitle">Your contact details</AppText>
            <AppInput
              label="Full name"
              required
              value={contact.fullName}
              onChangeText={(v) => setContact((c) => ({ ...c, fullName: v }))}
              placeholder="As per government ID"
              autoCapitalize="words"
            />
            <AppInput
              label="Email"
              required
              value={contact.email}
              onChangeText={(v) => setContact((c) => ({ ...c, email: v }))}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              leadingIcon="mail"
            />
            <AppInput
              label="Mobile"
              required
              value={contact.mobile}
              onChangeText={(v) => setContact((c) => ({ ...c, mobile: v }))}
              placeholder="+91 …"
              keyboardType="phone-pad"
              leadingIcon="phone"
            />
            <ConsentToggle
              checked={consent}
              onChange={setConsent}
              label="I agree to be contacted by the Yatra Expertz travel team about this enquiry."
            />
          </AppCard>

          {error ? (
            <AppText variant="bodySecondary" color="error" style={styles.error}>
              {error}
            </AppText>
          ) : null}

          <AppButton
            title={kind === 'flight' ? 'Request flight options' : 'Request bus options'}
            onPress={handleSubmit}
            loading={submitting}
            disabled={submitting}
            fullWidth
          />
          <AppText variant="caption" color="textMuted" align="center">
            Submitted enquiries appear in Trips once processed. No payment is collected.
          </AppText>
        </View>
      </ScreenContainer>
    </TransportGate>
  );
}

const styles = StyleSheet.create({
  body: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.huge },
  card: { gap: Spacing.md },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  error: { textAlign: 'center' },
});
