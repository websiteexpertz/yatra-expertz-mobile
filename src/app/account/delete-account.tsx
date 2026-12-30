import { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { router } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProfileGate } from '@/components/profile/ProfileGate';
import { useAuth } from '@/context/AuthContext';
import { ProfileApiError, requestAccountDeletion } from '@/services/profileApi';
import { SUPPORT_CONTACT } from '@/constants/profile';
import { Spacing } from '@/constants/theme';

function newDeletionRequestId(): string {
  return `p13del-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export default function DeleteAccountScreen() {
  const { status, user, logout } = useAuth();
  const authenticated = status === 'authenticated' && Boolean(user);

  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirmation?: string }>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // Stable per deletion attempt — retries reuse it so the backend dedupes;
  // regenerated only after a completed/cancelled flow.
  const requestIdRef = useRef(newDeletionRequestId());

  const submit = async () => {
    if (busy) return;
    const e: typeof errors = {};
    if (!password) e.password = 'Enter your current password.';
    if (confirmation.trim() !== 'DELETE') e.confirmation = 'Type DELETE to confirm.';
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    Alert.alert(
      'Delete account permanently?',
      'This cannot be undone. Your profile, sign-in credentials and sessions will be removed immediately.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete My Account',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            setFormError(null);
            try {
              const result = await requestAccountDeletion(password, requestIdRef.current);
              if (result.status === 'completed') {
                // Server has revoked every session — clear local state and
                // return to the guest experience.
                await logout();
                router.replace('/(tabs)/profile');
              } else {
                setFormError('Deletion is still processing. Please try again shortly.');
              }
            } catch (err) {
              if (err instanceof ProfileApiError && err.status === 409) {
                setFormError(err.message);
              } else {
                setFormError(
                  err instanceof ProfileApiError ? err.message : 'Could not delete your account. Please try again.',
                );
              }
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  return (
    <ProfileGate
      title="Delete Account"
      subtitle="Permanently remove your account"
      authenticated={authenticated}>
      <ScreenContainer scroll>
        <PageHeader title="Delete Account" subtitle="Permanently remove your account" showBack />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <AppCard padding="lg" style={styles.card}>
              <AppText variant="cardTitle">What gets deleted</AppText>
              <AppText variant="bodySecondary" color="textSecondary">
                Your profile details, profile photo, email and mobile sign-in credentials, all active
                sessions, notification preferences and saved drafts are removed. You will be signed
                out of every device immediately.
              </AppText>
            </AppCard>

            <AppCard padding="lg" style={styles.card}>
              <AppText variant="cardTitle">What may be retained</AppText>
              <AppText variant="bodySecondary" color="textSecondary">
                Booking, payment, invoice and support records may be retained as required for genuine
                transaction history, financial records and dispute resolution — linked only to an
                anonymized account reference. Active bookings are not cancelled and no refunds are
                issued by deletion; contact {SUPPORT_CONTACT.email} for booking questions first.
              </AppText>
            </AppCard>

            <AppCard padding="lg" style={styles.card}>
              <AppText variant="cardTitle">Confirm deletion</AppText>
              <AppInput
                label="Current password"
                required
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setErrors((p) => ({ ...p, password: undefined }));
                }}
                error={errors.password}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                trailingIcon={showPassword ? 'eyeOff' : 'eye'}
                onTrailingIconPress={() => setShowPassword((s) => !s)}
              />
              <AppInput
                label='Type DELETE to confirm'
                required
                value={confirmation}
                onChangeText={(v) => {
                  setConfirmation(v);
                  setErrors((p) => ({ ...p, confirmation: undefined }));
                }}
                error={errors.confirmation}
                autoCapitalize="characters"
                autoCorrect={false}
              />
              {formError ? (
                <AppText variant="bodySecondary" color="error" align="center">
                  {formError}
                </AppText>
              ) : null}
              <AppButton
                title={busy ? 'Deleting…' : 'Delete My Account'}
                variant="destructive"
                onPress={() => void submit()}
                loading={busy}
                fullWidth
              />
            </AppCard>
          </ScrollView>
        </KeyboardAvoidingView>
      </ScreenContainer>
    </ProfileGate>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.lg,
    paddingBottom: Spacing.huge,
  },
  card: {
    gap: Spacing.sm,
  },
});
