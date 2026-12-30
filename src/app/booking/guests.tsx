import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { BookingPriceSummary, StaySummaryCard } from '@/components/accommodation/BookingPriceSummary';
import { StickyBookingBar } from '@/components/accommodation/StickyBookingBar';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { useAuth } from '@/context/AuthContext';
import { useBookingDraft } from '@/context/BookingContext';
import { estimateStayTotal } from '@/services/accommodationApi';
import type { BookingDraft, GuestDetails } from '@/types/booking';
import { nightsBetween } from '@/utils/dates';
import { Spacing } from '@/constants/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type GuestDetailsFormProps = {
  draft: BookingDraft;
};

/**
 * Guest contact form. Mounted only after auth resolves so profile
 * prefill is a one-time useState initializer — no effect-driven setState.
 * Keyed by account id so an account switch remounts with clean state.
 */
function GuestDetailsForm({ draft }: GuestDetailsFormProps) {
  const { user } = useAuth();
  const { setGuestDetails } = useBookingDraft();
  const [name, setName] = useState(draft.guestDetails?.name || user?.name || '');
  const [email, setEmail] = useState(draft.guestDetails?.email || user?.email || '');
  const [phone, setPhone] = useState(draft.guestDetails?.phone || user?.mobile || '');
  const [specialRequests, setSpecialRequests] = useState(draft.guestDetails?.specialRequests || '');
  const [errors, setErrors] = useState<Partial<Record<keyof GuestDetails, string>>>({});

  const nights = draft.search.checkIn && draft.search.checkOut
    ? nightsBetween(draft.search.checkIn, draft.search.checkOut)
    : 0;

  const estimate = draft.roomSelections.reduce((sum, sel) => {
    const room = draft.property.rooms?.find((r) => r.id === sel.roomId);
    const rate = room?.price ?? draft.property.price;
    return sum + estimateStayTotal(rate, nights, sel.roomCount);
  }, 0);

  const validate = (): GuestDetails | null => {
    const next: GuestDetails = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      specialRequests: specialRequests.trim(),
    };
    const errs: typeof errors = {};
    if (next.name.length < 2) errs.name = 'Enter the guest\'s full name.';
    if (!EMAIL_RE.test(next.email)) errs.email = 'Enter a valid email address.';
    const digits = next.phone.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) errs.phone = 'Enter a valid mobile number including country code.';
    setErrors(errs);
    return Object.keys(errs).length === 0 ? next : null;
  };

  const handleContinue = () => {
    const details = validate();
    if (!details) return;
    setGuestDetails(details);
    router.push('/booking/review');
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['left', 'right', 'bottom']}>
      <PageHeader title="Guest details" subtitle={draft.property.name} showBack />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <StaySummaryCard
          propertyName={draft.property.name}
          location={draft.property.location}
          checkIn={draft.search.checkIn}
          checkOut={draft.search.checkOut}
          nights={nights}
        />

        <View style={styles.form}>
          <AppInput
            label="Full name"
            required
            value={name}
            onChangeText={setName}
            error={errors.name}
            autoComplete="name"
            textContentType="name"
          />
          <AppInput
            label="Email"
            required
            value={email}
            onChangeText={setEmail}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
          />
          <AppInput
            label="Mobile number"
            required
            value={phone}
            onChangeText={setPhone}
            error={errors.phone}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            placeholder="+91 …"
          />
          <AppInput
            label="Special requests (optional)"
            value={specialRequests}
            onChangeText={setSpecialRequests}
            multiline
            numberOfLines={3}
            style={styles.multiline}
          />
        </View>

        <AppText variant="caption" color="textMuted">
          These details are used only for this booking and are not saved to your profile.
        </AppText>

        <BookingPriceSummary estimateTotal={estimate} estimateLabel="Estimated stay total" />
        <View style={{ height: 100 }} />
      </ScrollView>

      <StickyBookingBar label="Review booking" onPress={handleContinue} />
    </ScreenContainer>
  );
}

/** Guest contact details — editable per booking, never writes the profile. */
export default function BookingGuestsScreen() {
  const { draft } = useBookingDraft();
  const { user, status } = useAuth();

  if (!draft) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Guest details" showBack />
        <EmptyState
          icon="searchOff"
          title="No booking in progress"
          message="Choose a property and dates first."
          actionLabel="Back to Home"
          onAction={() => router.replace('/')}
        />
      </ScreenContainer>
    );
  }

  if (status === 'loading') {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Guest details" showBack />
        <LoadingState label="Loading your details…" />
      </ScreenContainer>
    );
  }

  return <GuestDetailsForm key={user?.id ?? 'guest'} draft={draft} />;
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.lg },
  form: { gap: Spacing.md },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
});
