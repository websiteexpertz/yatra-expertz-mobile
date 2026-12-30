import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterChip } from '@/components/ui/FilterChip';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { TravelGate } from '@/components/travel/TravelGate';
import { useAuth } from '@/context/AuthContext';
import { isSupportApiEnabled } from '@/config/environment';
import {
  SUPPORT_CATEGORIES,
  SUPPORT_ISSUE_TYPES,
  type SupportCategoryValue,
  type SupportIssueTypeValue,
} from '@/constants/support';
import { createSupportTicket } from '@/services/supportApi';
import type { SupportCreateResult } from '@/types/support';
import {
  validateEmail,
  validateMessage,
  validateName,
  validatePhone,
  validateSubject,
} from '@/utils/supportValidation';
import { Colors, Radius, Spacing } from '@/constants/theme';

const enabled = isSupportApiEnabled();

function newClientRequestId(): string {
  return `p12-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export default function CreateRequestScreen() {
  const { status, user } = useAuth();
  const params = useLocalSearchParams<{
    category?: string;
    issueType?: string;
    bookingRef?: string;
    bookingTitle?: string;
    bookingKind?: string;
    bookingStatus?: string;
  }>();

  if (!enabled) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Raise a support request" />
        <TravelGate enabled={false} moduleLabel="Support services">
          {null}
        </TravelGate>
      </ScreenContainer>
    );
  }
  if (status !== 'authenticated' || !user) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Raise a support request" />
        <EmptyState
          icon="support"
          title="Sign in to raise a request"
          message="Support requests are linked to your Yatra Expertz account so our team can verify your bookings and follow up with you."
          actionLabel="Sign In"
          onAction={() => router.push('/login?next=/support/create-request')}
        />
      </ScreenContainer>
    );
  }
  // Keyed by account — switching accounts mid-form remounts and clears PII.
  return <RequestForm key={user.id} user={user} params={params} />;
}

type FormParams = {
  category?: string;
  issueType?: string;
  bookingRef?: string;
  bookingTitle?: string;
  bookingKind?: string;
  bookingStatus?: string;
};

function RequestForm({
  user,
  params,
}: {
  user: { id: string; name?: string; email?: string; mobile?: string };
  params: FormParams;
}) {
  const initialCategory = SUPPORT_CATEGORIES.some((c) => c.value === params.category)
    ? (params.category as SupportCategoryValue)
    : 'general';
  const initialIssue = SUPPORT_ISSUE_TYPES.some((i) => i.value === params.issueType)
    ? (params.issueType as SupportIssueTypeValue)
    : null;

  const [category, setCategory] = useState<SupportCategoryValue>(initialCategory);
  const [issueType, setIssueType] = useState<SupportIssueTypeValue | null>(initialIssue);
  const [booking, setBooking] = useState<{ ref: string; title: string; kind: string; status: string } | null>(
    params.bookingRef
      ? {
          ref: params.bookingRef,
          title: params.bookingTitle ?? params.bookingRef,
          kind: params.bookingKind ?? 'booking',
          status: params.bookingStatus ?? '',
        }
      : null
  );
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [name, setName] = useState(user.name ?? '');
  const [email, setEmail] = useState(user.email ?? '');
  const [mobile, setMobile] = useState(user.mobile ?? '');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<SupportCreateResult | null>(null);
  // Stable per form instance — retries reuse it so the backend dedupes.
  const clientRequestIdRef = useRef(newClientRequestId());

  const categoryLabel = useMemo(
    () => SUPPORT_CATEGORIES.find((c) => c.value === category)?.label ?? category,
    [category]
  );

  const pickIssue = (value: SupportIssueTypeValue) => {
    setIssueType(value);
    const mapped = SUPPORT_ISSUE_TYPES.find((i) => i.value === value);
    if (mapped) setCategory(mapped.category as SupportCategoryValue);
    setErrors((e) => ({ ...e, issueType: undefined as never, category: undefined as never }));
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!issueType) next.issueType = 'Select what you need help with.';
    const s = validateSubject(subject);
    if (s) next.subject = s;
    const m = validateMessage(message);
    if (m) next.message = m;
    const n = validateName(name);
    if (n) next.name = n;
    const em = validateEmail(email);
    if (em) next.email = em;
    const ph = validatePhone(mobile);
    if (ph) next.mobile = ph;
    if (!consent) next.consent = 'Please confirm we may contact you about this request.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (submitting || result) return;
    if (!validate()) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await createSupportTicket({
        subject: subject.trim(),
        category,
        message: message.trim(),
        bookingReference: booking?.ref,
        clientRequestId: clientRequestIdRef.current,
      });
      setResult(res);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      setSubmitError(
        msg || 'Could not submit your request. Please check your connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Request received" />
        <AppCard padding="lg" style={styles.successCard}>
          <AppIcon name="checkCircle" size={40} color={Colors.success} />
          <AppText variant="cardTitle" style={styles.successTitle}>
            {result.deduplicated ? 'This request was already received' : 'Your support request was received'}
          </AppText>
          <AppText variant="bodySecondary" color="textSecondary" style={styles.successBody}>
            Reference: {result.ticketNumber}
            {'\n'}Our team will review it and respond during support hours. You can follow replies in My Support Requests.
          </AppText>
          <AppButton
            title="View my requests"
            onPress={() => router.replace('/support/requests')}
            style={styles.successAction}
          />
          <AppButton
            title="Back to Support"
            variant="text"
            onPress={() => router.replace('/support')}
          />
        </AppCard>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll>
      <PageHeader title="Raise a support request" subtitle="Our team typically responds during support hours" />

      {/* Issue type */}
      <AppText variant="cardTitle" style={styles.fieldLabel}>
        What do you need help with? <AppText variant="cardTitle" color="error">*</AppText>
      </AppText>
      <View style={styles.chipWrap}>
        {SUPPORT_ISSUE_TYPES.map((issue) => (
          <FilterChip
            key={issue.value}
            label={issue.label}
            selected={issueType === issue.value}
            onPress={() => pickIssue(issue.value)}
          />
        ))}
      </View>
      {errors.issueType ? <AppText variant="caption" color="error">{errors.issueType}</AppText> : null}

      {/* Category (derived from issue type, adjustable) */}
      <AppText variant="cardTitle" style={styles.fieldLabel}>
        Support category
      </AppText>
      <View style={styles.chipWrap}>
        {SUPPORT_CATEGORIES.map((c) => (
          <FilterChip key={c.value} label={c.label} selected={category === c.value} onPress={() => setCategory(c.value)} />
        ))}
      </View>

      {/* Related booking */}
      <AppText variant="cardTitle" style={styles.fieldLabel}>
        Related booking or enquiry <AppText variant="caption" color="textMuted">(optional)</AppText>
      </AppText>
      {booking ? (
        <AppCard padding="md" style={styles.bookingCard}>
          <View style={styles.bookingRow}>
            <AppIcon name="ticket" size={18} color={Colors.primary} />
            <View style={styles.bookingText}>
              <AppText variant="body" numberOfLines={1}>
                {booking.title}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {booking.ref}
                {booking.status ? ` · ${booking.status}` : ''}
              </AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change linked booking"
              onPress={() => router.push('/support/bookings')}
              style={styles.bookingAction}
            >
              <AppText variant="caption" color="primary">Change</AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Remove linked booking"
              onPress={() => setBooking(null)}
              style={styles.bookingAction}
            >
              <AppIcon name="close" size={16} color={Colors.textMuted} />
            </Pressable>
          </View>
        </AppCard>
      ) : (
        <AppButton
          title="Link a booking or enquiry"
          variant="outline"
          size="small"
          leadingIcon="trips"
          onPress={() => router.push('/support/bookings')}
          style={styles.linkBooking}
        />
      )}

      {/* Subject */}
      <AppInput
        label="Subject"
        required
        value={subject}
        onChangeText={setSubject}
        placeholder="Short summary of your issue"
        maxLength={160}
        error={errors.subject}
        containerStyle={styles.input}
      />

      {/* Description */}
      <AppInput
        label="Describe your issue"
        required
        value={message}
        onChangeText={setMessage}
        placeholder="Include relevant details — booking reference, dates, what happened"
        multiline
        numberOfLines={5}
        maxLength={5000}
        error={errors.message}
        containerStyle={styles.input}
        style={styles.multiline}
      />

      {/* Contact details (prefilled from session, editable) */}
      <AppInput
        label="Your name"
        required
        value={name}
        onChangeText={setName}
        placeholder="Full name"
        maxLength={120}
        autoCapitalize="words"
        error={errors.name}
        containerStyle={styles.input}
      />
      <AppInput
        label="Email address"
        required
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        maxLength={160}
        error={errors.email}
        containerStyle={styles.input}
      />
      <AppInput
        label="Mobile number"
        value={mobile}
        onChangeText={setMobile}
        placeholder="Optional — for urgent booking help"
        keyboardType="phone-pad"
        maxLength={20}
        error={errors.mobile}
        containerStyle={styles.input}
      />

      {/* Consent */}
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: consent }}
        onPress={() => setConsent((c) => !c)}
        style={styles.consentRow}
      >
        <View style={[styles.checkbox, consent && styles.checkboxChecked]}>
          {consent ? <AppIcon name="check" size={14} color={Colors.textOnPrimary} /> : null}
        </View>
        <AppText variant="bodySecondary" color="textSecondary" style={styles.consentText}>
          I agree that Yatra Expertz may use these details to respond to this request.{' '}
          <AppText variant="bodySecondary" color="error">*</AppText>
        </AppText>
      </Pressable>
      {errors.consent ? <AppText variant="caption" color="error">{errors.consent}</AppText> : null}

      {submitError ? (
        <AppText variant="bodySecondary" color="error" style={styles.submitError}>
          {submitError}
        </AppText>
      ) : null}

      <AppButton
        title={submitting ? 'Submitting…' : 'Submit request'}
        onPress={() => void submit()}
        loading={submitting}
        disabled={submitting || !!result}
        fullWidth
        style={styles.submit}
      />
      <AppText variant="caption" color="textMuted" style={styles.note}>
        Category: {categoryLabel}. Submitting records a support request only — it does not modify,
        cancel or refund any booking.
      </AppText>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  fieldLabel: { marginTop: Spacing.lg, marginBottom: Spacing.sm },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  bookingCard: { marginTop: Spacing.sm },
  bookingRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  bookingText: { flex: 1 },
  bookingAction: { padding: Spacing.xs },
  linkBooking: { marginTop: Spacing.sm, alignSelf: 'flex-start' },
  input: { marginTop: Spacing.md },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, marginTop: Spacing.lg },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: Radius.sm,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  consentText: { flex: 1 },
  submitError: { marginTop: Spacing.md },
  submit: { marginTop: Spacing.lg },
  note: { marginTop: Spacing.sm, textAlign: 'center' },
  successCard: { marginTop: Spacing.xl, alignItems: 'center' },
  successTitle: { marginTop: Spacing.md, textAlign: 'center' },
  successBody: { marginTop: Spacing.sm, textAlign: 'center' },
  successAction: { marginTop: Spacing.lg, alignSelf: 'stretch' },
});
