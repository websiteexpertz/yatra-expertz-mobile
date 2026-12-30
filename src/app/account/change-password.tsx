import { useState } from 'react';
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
import { changePassword, ProfileApiError } from '@/services/profileApi';
import { validateNewPassword } from '@/utils/profileValidation';
import { Spacing } from '@/constants/theme';

export default function ChangePasswordScreen() {
  const { status, user, logout, mockAuth } = useAuth();
  const authenticated = status === 'authenticated' && Boolean(user);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async () => {
    if (saving) return;
    const e: typeof errors = {};
    if (!current) e.current = 'Enter your current password.';
    const pwProblem = validateNewPassword(next);
    if (pwProblem) e.next = pwProblem;
    if (next !== confirm) e.confirm = 'Passwords do not match.';
    if (next === current && current) e.next = 'New password must differ from your current password.';
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    setSaving(true);
    setFormError(null);
    try {
      await changePassword(current, next);
      // The backend revokes all sessions on password change — require a
      // fresh sign-in rather than leaving a stale local session.
      Alert.alert('Password changed', 'For your security, please sign in again with your new password.', [
        {
          text: 'Sign In',
          onPress: async () => {
            await logout();
            router.replace('/login');
          },
        },
      ]);
    } catch (err) {
      if (err instanceof ProfileApiError) {
        if (err.status === 400 && /incorrect/i.test(err.message)) {
          setErrors({ current: 'Current password is incorrect.' });
        } else if (err.status === 429) {
          setFormError('Too many attempts. Please try again later.');
        } else {
          setFormError(err.message);
        }
      } else {
        setFormError('Could not change your password. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <ProfileGate title="Change Password" subtitle="Update your account password" authenticated={authenticated}>
      <ScreenContainer scroll>
        <PageHeader title="Change Password" subtitle="Update your account password" showBack />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
          <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <AppCard padding="lg" style={styles.card}>
              <AppInput
                label="Current password"
                required
                value={current}
                onChangeText={(v) => {
                  setCurrent(v);
                  setErrors((p) => ({ ...p, current: undefined }));
                }}
                error={errors.current}
                secureTextEntry={!showCurrent}
                autoCapitalize="none"
                trailingIcon={showCurrent ? 'eyeOff' : 'eye'}
                onTrailingIconPress={() => setShowCurrent((s) => !s)}
              />
              <AppInput
                label="New password"
                required
                value={next}
                onChangeText={(v) => {
                  setNext(v);
                  setErrors((p) => ({ ...p, next: undefined }));
                }}
                error={errors.next}
                secureTextEntry={!showNext}
                autoCapitalize="none"
                trailingIcon={showNext ? 'eyeOff' : 'eye'}
                onTrailingIconPress={() => setShowNext((s) => !s)}
              />
              <AppInput
                label="Confirm new password"
                required
                value={confirm}
                onChangeText={(v) => {
                  setConfirm(v);
                  setErrors((p) => ({ ...p, confirm: undefined }));
                }}
                error={errors.confirm}
                secureTextEntry={!showNext}
                autoCapitalize="none"
              />
              <AppText variant="caption" color="textMuted">
                Password must be at least 8 characters with an uppercase letter, a lowercase letter and a
                number. Changing your password signs out all devices.
              </AppText>
              {formError ? (
                <AppText variant="bodySecondary" color="error" align="center">
                  {formError}
                </AppText>
              ) : null}
              <AppButton title={saving ? 'Updating…' : 'Update Password'} onPress={() => void submit()} loading={saving} fullWidth />
            </AppCard>
            {mockAuth ? (
              <AppText variant="caption" color="textMuted" align="center">
                Demo session — password changes require the real backend.
              </AppText>
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </ScreenContainer>
    </ProfileGate>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: {
    gap: Spacing.lg,
    paddingBottom: Spacing.huge,
  },
  card: {
    gap: Spacing.md,
  },
});
