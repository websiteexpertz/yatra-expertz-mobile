import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { CounterField } from '@/components/transport/CounterField';
import { InfoBanner, SegmentedChoice, ConsentToggle } from '@/components/transport/SegmentedChoice';
import { LocationSuggestField, type LocationSuggestion } from '@/components/transport/LocationSuggestField';
import { TransportDateField } from '@/components/transport/TransportDateField';
import { TransportGate } from '@/components/transport/TransportGate';
import { TRANSPORT_CAPABILITIES } from '@/constants/transportCapabilities';
import { useAuth } from '@/context/AuthContext';
import { useTransportDraft } from '@/context/TransportDraftContext';
import {
  createCabBookingRequest,
  fetchCabFleet,
  fetchCabRoute,
  fetchLocationSuggestions,
  TransportApiError,
} from '@/services/transportApi';
import type {
  CabBookingRequest,
  CabRouteEstimate,
  CabTripDetails,
  CabVehicle,
  EnquiryContact,
} from '@/types/transport';
import {
  formatDuration,
  formatINR,
  isFutureOrToday,
  validateEnquiryContact,
} from '@/utils/transportForm';
import { Colors, Radius, Spacing } from '@/constants/theme';

type Step = 'route' | 'vehicle' | 'details' | 'done';
type TripType = CabTripDetails['tripType'];

const TRIP_OPTIONS: { value: TripType; label: string }[] = [
  { value: 'one-way', label: 'One way' },
  { value: 'round-trip', label: 'Round trip' },
  { value: 'airport-transfer', label: 'Airport transfer' },
  { value: 'hourly-rental', label: 'Hourly rental' },
];

const RENTAL_PACKAGES = ['4 Hours', '8 Hours', '12 Hours'];
const ROOF_CARRIER_FARE = 209; // mirrors backend constant — estimate only
const TIME_PLACEHOLDER = 'HH:mm';

/** Client-side ESTIMATE using the same fare fields the server applies. */
function estimateFare(vehicle: CabVehicle, distanceKm: number, tripType: TripType, roofCarrier: boolean): number {
  const billedKm = distanceKm * (tripType === 'round-trip' ? 2 : 1);
  const subtotal = Math.round(vehicle.baseFare + billedKm * vehicle.perKmRate + vehicle.driverAllowance);
  const tax = Math.round((subtotal * vehicle.taxPercent) / 100);
  return subtotal + tax + (roofCarrier ? ROOF_CARRIER_FARE : 0);
}

export default function CabsScreen() {
  const capability = TRANSPORT_CAPABILITIES.cab;
  const { user } = useAuth();
  const { setCabSession } = useTransportDraft();

  const [step, setStep] = useState<Step>('route');
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [route, setRoute] = useState<CabRouteEstimate | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  const [fleet, setFleet] = useState<CabVehicle[] | null>(null);
  const [fleetError, setFleetError] = useState(false);
  const [selected, setSelected] = useState<CabVehicle | null>(null);

  const [tripType, setTripType] = useState<TripType>('one-way');
  const [pickupDate, setPickupDate] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [returnTime, setReturnTime] = useState('');
  const [rentalPackage, setRentalPackage] = useState('8 Hours');
  const [passengers, setPassengers] = useState(1);
  const [luggage, setLuggage] = useState(0);
  const [roofCarrier, setRoofCarrier] = useState(false);
  const [specialRequests, setSpecialRequests] = useState('');

  const [contact, setContact] = useState<EnquiryContact>({
    fullName: user?.name ?? '',
    email: user?.email ?? '',
    mobile: user?.mobile ?? '',
  });
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [booking, setBooking] = useState<CabBookingRequest | null>(null);
  const submitGuard = useRef(false);

  const suggestions = useCallback(
    (q: string) =>
      fetchLocationSuggestions(q).then((list) =>
        list.map((s): LocationSuggestion => ({ id: s.id, label: s.label, detail: s.detail }))
      ),
    []
  );

  useEffect(() => {
    if (step !== 'vehicle' || fleet !== null) return;
    let cancelled = false;
    fetchCabFleet()
      .then((list) => {
        if (!cancelled) setFleet(list);
      })
      .catch(() => {
        if (!cancelled) setFleetError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [step, fleet]);

  const handleRoute = async () => {
    setRouteError(null);
    if (!pickup.trim() || !dropoff.trim()) {
      setRouteError('Enter pickup and drop-off locations.');
      return;
    }
    if (pickup.trim().toLowerCase() === dropoff.trim().toLowerCase()) {
      setRouteError('Pickup and drop-off must be different.');
      return;
    }
    setRouteLoading(true);
    try {
      const estimate = await fetchCabRoute(pickup.trim(), dropoff.trim());
      if (estimate.distanceKm <= 0) {
        setRouteError('Could not estimate this route. Try more specific city or area names.');
        return;
      }
      setRoute(estimate);
      setStep('vehicle');
    } catch (e) {
      setRouteError(
        e instanceof TransportApiError
          ? e.message
          : 'Location lookup is temporarily unavailable. Please try again.'
      );
    } finally {
      setRouteLoading(false);
    }
  };

  const handleSelectVehicle = (vehicle: CabVehicle) => {
    if (passengers > vehicle.seats) {
      setSubmitError(`${vehicle.model} seats up to ${vehicle.seats} passengers.`);
      return;
    }
    setSubmitError(null);
    setSelected(vehicle);
    setStep('details');
  };

  const validateDetails = (): string | null => {
    if (!isFutureOrToday(pickupDate)) return 'Select a valid pickup date (today or later).';
    if (!/^\d{2}:\d{2}$/.test(pickupTime)) return 'Enter pickup time as HH:mm.';
    if (tripType === 'round-trip') {
      if (!isFutureOrToday(returnDate)) return 'Select a valid return date.';
      if (returnDate < pickupDate) return 'Return date must be on or after pickup date.';
    }
    if (!selected) return 'Choose a vehicle.';
    if (passengers > selected.seats) return `This vehicle seats up to ${selected.seats} passengers.`;
    if (luggage > selected.luggageCapacity) return `This vehicle can carry up to ${selected.luggageCapacity} bags.`;
    if (roofCarrier && !selected.roofCarrierAvailable) return 'Roof carrier is not available for this vehicle.';
    const contactError = validateEnquiryContact({
      fullName: contact.fullName,
      email: contact.email,
      mobile: contact.mobile,
    });
    if (contactError) return contactError;
    if (!consent) return 'Please accept the consent to submit your cab request.';
    return null;
  };

  const handleSubmit = async () => {
    const problem = validateDetails();
    if (problem) {
      setSubmitError(problem);
      return;
    }
    if (!selected || submitGuard.current) return;
    submitGuard.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const details: CabTripDetails = {
        tripType,
        pickupDate,
        pickupTime,
        returnDate: tripType === 'round-trip' ? returnDate : undefined,
        returnTime: tripType === 'round-trip' ? returnTime || undefined : undefined,
        passengers,
        luggage,
        stops: [],
        roofCarrier,
        specialRequests: tripType === 'hourly-rental' ? rentalPackage : specialRequests,
      };
      const result = await createCabBookingRequest({
        cabId: selected.id,
        pickupLocation: pickup.trim(),
        dropoffLocation: dropoff.trim(),
        details,
        contact: { fullName: contact.fullName.trim(), phone: contact.mobile.trim(), email: contact.email.trim() },
      });
      const vehicle = selected;
      setBooking({ ...result, vehicleModel: vehicle.model, vehicleCategory: vehicle.category });
      setCabSession({ booking: result, vehicle, pickupLocation: pickup.trim(), dropoffLocation: dropoff.trim() });
      setStep('done');
    } catch (e) {
      setSubmitError(
        e instanceof TransportApiError ? e.message : 'Could not submit your cab request. Please try again.'
      );
    } finally {
      submitGuard.current = false;
      setSubmitting(false);
    }
  };

  const renderRouteStep = () => (
    <>
      <AppCard style={styles.card}>
        <AppText variant="cardTitle">Your trip</AppText>
        <LocationSuggestField
          label="Pickup location"
          required
          icon="location"
          value={pickup}
          onChangeText={setPickup}
          onSelect={(s: LocationSuggestion) => setPickup(s.label)}
          fetchSuggestions={suggestions}
          placeholder="City, area or airport"
        />
        <LocationSuggestField
          label="Drop-off location"
          required
          icon="map"
          value={dropoff}
          onChangeText={setDropoff}
          onSelect={(s: LocationSuggestion) => setDropoff(s.label)}
          fetchSuggestions={suggestions}
          placeholder="City, area or airport"
        />
        {routeError ? (
          <AppText variant="bodySecondary" color="error">
            {routeError}
          </AppText>
        ) : null}
      </AppCard>
      <InfoBanner
        icon="info"
        title="Fare estimate first"
        message="We calculate the distance, show vehicle options with estimated fares, and only then take your booking request. No payment is collected."
      />
      <AppButton title="Check fares" onPress={handleRoute} loading={routeLoading} disabled={routeLoading} fullWidth />
    </>
  );

  const renderVehicleStep = () => (
    <>
      {route ? (
        <InfoBanner
          icon="route"
          title={`Estimated ${route.distanceKm} km · ${formatDuration(route.durationMinutes)}`}
          message="Distance is an estimate from the routing service; final fare is confirmed by our team."
        />
      ) : null}
      {fleet === null && !fleetError ? <LoadingState label="Loading vehicles…" /> : null}
      {fleetError ? (
        <ErrorState title="Couldn't load vehicles" message="Check your connection and try again." onRetry={() => { setFleet(null); setFleetError(false); }} />
      ) : null}
      {fleet !== null && fleet.length === 0 ? (
        <EmptyState icon="cabs" title="No vehicles available" message="No cabs are available right now. Please try again later." />
      ) : null}
      {(fleet ?? []).map((vehicle) => {
        const estimate = route ? estimateFare(vehicle, route.distanceKm, tripType, roofCarrier) : 0;
        const fits = passengers <= vehicle.seats && luggage <= vehicle.luggageCapacity;
        return (
          <Pressable
            key={vehicle.id}
            accessibilityRole="button"
            onPress={() => handleSelectVehicle(vehicle)}
            style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
            <AppCard style={styles.vehicleCard}>
              <View style={styles.vehicleRow}>
                <View style={styles.vehicleIcon}>
                  <AppIcon name="cabs" size={22} color={Colors.primary} />
                </View>
                <View style={styles.vehicleText}>
                  <AppText variant="cardTitle">{vehicle.model}</AppText>
                  <AppText variant="caption" color="textMuted">
                    {vehicle.category}
                    {vehicle.fuelType ? ` · ${vehicle.fuelType}` : ''}
                    {vehicle.color ? ` · ${vehicle.color}` : ''}
                  </AppText>
                  <AppText variant="caption" color="textSecondary">
                    {vehicle.seats} seats · {vehicle.luggageCapacity} bags
                    {vehicle.roofCarrierAvailable ? ' · roof carrier' : ''}
                  </AppText>
                </View>
                <View style={styles.vehicleFare}>
                  <AppText variant="bodySecondary" color="textMuted">
                    est.
                  </AppText>
                  <AppText variant="cardTitle" color="primary">
                    {formatINR(estimate)}
                  </AppText>
                </View>
              </View>
              {!fits ? (
                <AppText variant="caption" color="error">
                  Too small for {passengers} passengers / {luggage} bags
                </AppText>
              ) : null}
            </AppCard>
          </Pressable>
        );
      })}
      <AppButton title="Back" variant="outline" onPress={() => { setStep('route'); setFleet(null); setSelected(null); }} fullWidth />
    </>
  );

  const renderDetailsStep = () => (
    <>
      <AppCard style={styles.card}>
        <AppText variant="cardTitle">Trip details</AppText>
        <SegmentedChoice label="Trip type" value={tripType} onChange={setTripType} options={TRIP_OPTIONS} />
        <TransportDateField label="Pickup date" required value={pickupDate} onChange={setPickupDate} />
        <AppInput label="Pickup time" required value={pickupTime} onChangeText={setPickupTime} placeholder={TIME_PLACEHOLDER} keyboardType="numbers-and-punctuation" leadingIcon="clock" />
        {tripType === 'round-trip' ? (
          <>
            <TransportDateField label="Return date" required value={returnDate} onChange={setReturnDate} minDateKey={pickupDate || undefined} />
            <AppInput label="Return time" value={returnTime} onChangeText={setReturnTime} placeholder={TIME_PLACEHOLDER} keyboardType="numbers-and-punctuation" leadingIcon="clock" />
          </>
        ) : null}
        {tripType === 'hourly-rental' ? (
          <SegmentedChoice
            label="Rental package"
            value={rentalPackage}
            onChange={setRentalPackage}
            options={RENTAL_PACKAGES.map((p) => ({ value: p, label: p }))}
          />
        ) : null}
        <CounterField label="Passengers" value={passengers} onChange={setPassengers} min={1} max={20} />
        <CounterField label="Luggage bags" value={luggage} onChange={setLuggage} min={0} max={20} />
        {selected?.roofCarrierAvailable ? (
          <ConsentToggle
            checked={roofCarrier}
            onChange={setRoofCarrier}
            label={`Add roof carrier (+${formatINR(ROOF_CARRIER_FARE)} estimated)`}
          />
        ) : null}
        <AppInput
          label={tripType === 'hourly-rental' ? 'Notes (optional)' : 'Special requests (optional)'}
          value={specialRequests}
          onChangeText={setSpecialRequests}
          placeholder="Timing, stops, accessibility…"
          multiline
          numberOfLines={3}
          style={styles.multiline}
        />
      </AppCard>

      {selected && route ? (
        <InfoBanner
          icon="card"
          title={`Estimated fare ${formatINR(estimateFare(selected, route.distanceKm, tripType, roofCarrier))}`}
          message="Estimate only — our team confirms the final fare and availability before any payment."
        />
      ) : null}

      <AppCard style={styles.card}>
        <AppText variant="cardTitle">Your contact details</AppText>
        <AppInput label="Full name" required value={contact.fullName} onChangeText={(v) => setContact((c) => ({ ...c, fullName: v }))} autoCapitalize="words" />
        <AppInput label="Mobile" required value={contact.mobile} onChangeText={(v) => setContact((c) => ({ ...c, mobile: v }))} keyboardType="phone-pad" leadingIcon="phone" />
        <AppInput label="Email" required value={contact.email} onChangeText={(v) => setContact((c) => ({ ...c, email: v }))} keyboardType="email-address" autoCapitalize="none" leadingIcon="mail" />
        <ConsentToggle
          checked={consent}
          onChange={setConsent}
          label="I agree to be contacted by the Yatra Expertz team about this cab request."
        />
      </AppCard>

      {submitError ? (
        <AppText variant="bodySecondary" color="error" style={styles.error}>
          {submitError}
        </AppText>
      ) : null}

      <AppButton title="Send cab request" onPress={handleSubmit} loading={submitting} disabled={submitting} fullWidth />
      <AppText variant="caption" color="textMuted" align="center">
        Creates a pending, unpaid request — not a confirmed booking.
      </AppText>
      <AppButton title="Back" variant="outline" onPress={() => setStep('vehicle')} fullWidth />
    </>
  );

  const renderDoneStep = () => (
    <>
      <View style={styles.doneIcon}>
        <AppIcon name="checkCircle" size={44} color={Colors.primary} />
      </View>
      <AppText variant="sectionHeading" align="center">
        Cab request received
      </AppText>
      <AppCard style={styles.card}>
        <AppText variant="bodySecondary" color="textSecondary">
          Reference
        </AppText>
        <AppText variant="cardTitle" selectable>
          {booking?.bookingReference ?? '—'}
        </AppText>
        {booking ? (
          <AppText variant="bodySecondary">
            Estimated fare: <AppText variant="cardTitle">{formatINR(booking.estimatedFare)}</AppText>
          </AppText>
        ) : null}
        <InfoBanner
          icon="clock"
          title="Pending · Unpaid"
          message="Our team will confirm vehicle availability and the final fare, then contact you. No payment has been collected."
        />
      </AppCard>
      <AppButton title="Done" onPress={() => router.replace('/' as never)} fullWidth />
    </>
  );

  return (
    <TransportGate kindLabel={capability.title}>
      <ScreenContainer scroll>
        <PageHeader
          title={capability.title}
          subtitle={step === 'done' ? 'Request summary' : capability.summary}
          showBack={step !== 'done'}
        />
        <View style={styles.body}>
          {step === 'route' ? renderRouteStep() : null}
          {step === 'vehicle' ? renderVehicleStep() : null}
          {step === 'details' ? renderDetailsStep() : null}
          {step === 'done' ? renderDoneStep() : null}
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
  vehicleCard: { gap: Spacing.xs },
  vehicleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  vehicleIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleText: { flex: 1, gap: 2 },
  vehicleFare: { alignItems: 'flex-end', gap: 2 },
  doneIcon: {
    width: 88,
    height: 88,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: Spacing.xl,
  },
});
