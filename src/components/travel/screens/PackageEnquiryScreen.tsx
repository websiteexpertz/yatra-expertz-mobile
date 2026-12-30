import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { CounterField } from '@/components/transport/CounterField';
import { TransportDateField } from '@/components/transport/TransportDateField';
import { ConsentToggle, InfoBanner, SegmentedChoice } from '@/components/transport/SegmentedChoice';
import { PageHeader } from '@/components/layout/PageHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { TravelGate } from '@/components/travel/TravelGate';
import { useAuth } from '@/context/AuthContext';
import { EMPTY_PACKAGE_ENQUIRY_DRAFT, usePackageDraft } from '@/context/PackageDraftContext';
import { PACKAGES_API_ENABLED, submitPackageEnquiry, TravelApiError } from '@/services/packagesApi';
import type { EnquiryContact } from '@/types/transport';
import { newClientRequestId, validateEnquiryContact } from '@/utils/transportForm';
import { Spacing } from '@/constants/theme';

/**
 * Package enquiry form → POST /api/package-inquiries only.
 * Creates a PENDING enquiry record — never a booking, never a payment.
 * clientRequestId is generated once per draft and reused on retry, so a
 * double-submit deduplicates server-side.
 */
export function PackageEnquiryScreen() {
  const { user } = useAuth();
  const { enquiryPackage, enquiryDraft, setEnquiryDraft, setLastPackageEnquiry, clearPackageState } = usePackageDraft();

  const draft = { ...EMPTY_PACKAGE_ENQUIRY_DRAFT, ...enquiryDraft };
  const patch = (p: Partial<typeof draft>) => setEnquiryDraft({ ...draft, ...p });

  const [contact, setContact] = useState<EnquiryContact>({ fullName: '', email: '', mobile: '' });
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef<string>(newClientRequestId('p10-pkg'));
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

  if (!enquiryPackage) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Package enquiry" showBack />
        <View style={styles.body}>
          <InfoBanner
            icon="info"
            title="No package selected"
            message="Pick a package from the Holiday Packages list to send an enquiry."
          />
          <AppButton title="Browse packages" onPress={() => router.replace('/packages' as never)} fullWidth />
        </View>
      </ScreenContainer>
    );
  }

  const validate = (): string | null => {
    if (draft.startDate && draft.startDate < new Date().toISOString().slice(0, 10)) {
      return 'Start date cannot be in the past.';
    }
    if (draft.adults < 1) return 'At least one adult is required.';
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
      const result = await submitPackageEnquiry(enquiryPackage, draft, contact, requestIdRef.current);
      setLastPackageEnquiry({ inquiryId: result.inquiryId, packageTitle: enquiryPackage.title });
      clearPackageState();
      requestIdRef.current = newClientRequestId('p10-pkg');
      router.push(`/enquiry-success?kind=package&id=${encodeURIComponent(result.inquiryId)}` as never);
    } catch (e) {
      if (e instanceof TravelApiError && e.status === 429) {
        setError('Too many enquiries submitted. Please try again later.');
      } else {
        setError(e instanceof Error ? e.message : 'Could not submit your enquiry. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <TravelGate enabled={PACKAGES_API_ENABLED} moduleLabel="Holiday packages">
      <ScreenContainer scroll>
        <PageHeader title="Package enquiry" subtitle={enquiryPackage.title} showBack />
        <View style={styles.body}>
          <InfoBanner
            icon="info"
            title="Enquiry, not a booking"
            message="This sends your travel requirements to our team. No booking, seat or payment is created — we will contact you with a verified quote."
          />

          <AppCard style={styles.card}>
            <AppText variant="cardTitle">Travel details</AppText>
            <TransportDateField
              label="Preferred start date (optional)"
              value={draft.startDate || undefined}
              onChange={(v) => patch({ startDate: v })}
            />
            <CounterField label="Adults" value={draft.adults} onChange={(v) => patch({ adults: v })} min={1} max={10} />
            <CounterField label="Children" value={draft.children} onChange={(v) => patch({ children: v })} min={0} max={8} />
            <SegmentedChoice
              label="Accommodation type"
              value={draft.accommodationType}
              onChange={(v) => patch({ accommodationType: v })}
              options={[
                { value: 'Standard', label: 'Standard' },
                { value: 'Deluxe', label: 'Deluxe' },
                { value: 'Luxury', label: 'Luxury' },
              ]}
            />
            <SegmentedChoice
              label="Mode of travel"
              value={draft.modeOfTravel}
              onChange={(v) => patch({ modeOfTravel: v })}
              options={[
                { value: 'Road', label: 'Road' },
                { value: 'Flight', label: 'Flight' },
                { value: 'Train', label: 'Train' },
                { value: 'Mixed', label: 'Mixed' },
              ]}
            />
            {draft.modeOfTravel === 'Road' || draft.modeOfTravel === 'Mixed' ? (
              <SegmentedChoice
                label="Car type"
                value={draft.carType}
                onChange={(v) => patch({ carType: v })}
                options={[
                  { value: 'Hatchback', label: 'Hatchback' },
                  { value: 'Sedan', label: 'Sedan' },
                  { value: 'SUV', label: 'SUV' },
                  { value: 'Tempo Traveller', label: 'Tempo Traveller' },
                ]}
              />
            ) : null}
            <AppInput
              label="Budget (optional)"
              value={draft.budget}
              onChangeText={(v) => patch({ budget: v })}
              placeholder="e.g. ₹40,000 per person"
              keyboardType="default"
            />
            <AppInput
              label="Special requirements (optional)"
              value={draft.additionalDetails}
              onChangeText={(v) => patch({ additionalDetails: v })}
              placeholder="Dietary needs, accessibility, room preferences…"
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
            title="Send package enquiry"
            onPress={handleSubmit}
            loading={submitting}
            disabled={submitting}
            fullWidth
          />
          <AppText variant="caption" color="textMuted" align="center">
            Your enquiry is recorded as pending. No payment is collected at this stage.
          </AppText>
        </View>
      </ScreenContainer>
    </TravelGate>
  );
}

const styles = StyleSheet.create({
  body: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.huge },
  card: { gap: Spacing.md },
  multiline: { minHeight: 80, textAlignVertical: 'top', height: undefined },
  error: { textAlign: 'center' },
});
