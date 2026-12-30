import { router } from 'expo-router';
import { useRef, useState } from 'react';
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
import { createSupportTicket } from '@/services/supportApi';
import type { SupportCreateResult } from '@/types/support';
import { validateMessage, validateRating } from '@/utils/supportValidation';
import { Colors, Spacing } from '@/constants/theme';

const enabled = isSupportApiEnabled();

const SERVICE_AREAS = [
  'Overall app experience',
  'Hotel bookings',
  'Cab bookings',
  'Packages',
  'Payments',
  'Customer support',
  'Something else',
] as const;

function newClientRequestId(): string {
  return `p12fb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export default function FeedbackScreen() {
  const { status, user } = useAuth();

  if (!enabled) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Share feedback" />
        <TravelGate enabled={false} moduleLabel="Feedback">
          {null}
        </TravelGate>
      </ScreenContainer>
    );
  }
  if (status !== 'authenticated') {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Share feedback" />
        <EmptyState
          icon="support"
          title="Sign in to share feedback"
          message="Feedback is linked to your account so our team can follow up if needed."
          actionLabel="Sign In"
          onAction={() => router.push('/login?next=/support/feedback')}
        />
      </ScreenContainer>
    );
  }
  return <FeedbackForm key={user?.id ?? 'unknown'} />;
}

/**
 * Feedback is submitted through the verified support-ticket pipeline with
 * category 'feedback' — there is no separate feedback backend, and we do
 * not fake one. The rating and service area are encoded in the subject and
 * message so support staff see them in the normal workflow.
 */
function FeedbackForm() {
  const [rating, setRating] = useState<number | null>(null);
  const [area, setArea] = useState<string>(SERVICE_AREAS[0]);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<SupportCreateResult | null>(null);
  const clientRequestIdRef = useRef(newClientRequestId());

  const submit = async () => {
    if (submitting || result) return;
    const next: Record<string, string> = {};
    const r = validateRating(rating);
    if (r) next.rating = r;
    const m = validateMessage(message);
    if (m) next.message = m;
    setErrors(next);
    if (Object.keys(next).length > 0 || rating === null) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await createSupportTicket({
        subject: `App feedback — ${area} (${rating}/5)`,
        category: 'feedback',
        message: `Service area: ${area}\nRating: ${rating}/5\n\n${message.trim()}`,
        clientRequestId: clientRequestIdRef.current,
      });
      setResult(res);
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not submit feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Feedback received" />
        <AppCard padding="lg" style={styles.successCard}>
          <AppIcon name="checkCircle" size={40} color={Colors.success} />
          <AppText variant="cardTitle" style={styles.successTitle}>
            Thank you for your feedback
          </AppText>
          <AppText variant="bodySecondary" color="textSecondary" style={styles.successBody}>
            Reference: {result.ticketNumber}
            {'\n'}Your feedback has been shared with the Yatra Expertz team.
          </AppText>
          <AppButton title="Back to Support" onPress={() => router.replace('/support')} style={styles.successAction} />
        </AppCard>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll>
      <PageHeader title="Share feedback" subtitle="Help us improve the app and our services" />

      <AppText variant="cardTitle" style={styles.fieldLabel}>
        Overall rating <AppText variant="cardTitle" color="error">*</AppText>
      </AppText>
      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={`Rate ${n} out of 5`}
            accessibilityState={{ selected: rating === n }}
            onPress={() => {
              setRating(n);
              setErrors((e) => ({ ...e, rating: undefined as never }));
            }}
            style={styles.star}
          >
            <AppIcon name="star" size={30} color={rating !== null && n <= rating ? Colors.warning : Colors.borderStrong} />
          </Pressable>
        ))}
      </View>
      {errors.rating ? <AppText variant="caption" color="error">{errors.rating}</AppText> : null}

      <AppText variant="cardTitle" style={styles.fieldLabel}>
        What is this about?
      </AppText>
      <View style={styles.chipWrap}>
        {SERVICE_AREAS.map((a) => (
          <FilterChip key={a} label={a} selected={area === a} onPress={() => setArea(a)} />
        ))}
      </View>

      <AppInput
        label="Your feedback"
        required
        value={message}
        onChangeText={setMessage}
        placeholder="Tell us what went well or what we can improve…"
        multiline
        numberOfLines={5}
        maxLength={5000}
        error={errors.message}
        containerStyle={styles.input}
        style={styles.multiline}
      />

      {submitError ? (
        <AppText variant="bodySecondary" color="error" style={styles.submitError}>
          {submitError}
        </AppText>
      ) : null}

      <AppButton
        title={submitting ? 'Submitting…' : 'Submit feedback'}
        onPress={() => void submit()}
        loading={submitting}
        disabled={submitting || !!result}
        fullWidth
        style={styles.submit}
      />
      <AppText variant="caption" color="textMuted" style={styles.note}>
        Feedback is sent to our support team through the same secure channel as support requests.
      </AppText>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  fieldLabel: { marginTop: Spacing.lg, marginBottom: Spacing.sm },
  starsRow: { flexDirection: 'row', gap: Spacing.sm },
  star: { padding: Spacing.xs },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  input: { marginTop: Spacing.lg },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  submitError: { marginTop: Spacing.md },
  submit: { marginTop: Spacing.lg },
  note: { marginTop: Spacing.sm, textAlign: 'center' },
  successCard: { marginTop: Spacing.xl, alignItems: 'center' },
  successTitle: { marginTop: Spacing.md, textAlign: 'center' },
  successBody: { marginTop: Spacing.sm, textAlign: 'center' },
  successAction: { marginTop: Spacing.lg, alignSelf: 'stretch' },
});
