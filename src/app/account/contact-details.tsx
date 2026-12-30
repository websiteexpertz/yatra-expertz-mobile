import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProfileGate } from '@/components/profile/ProfileGate';
import { InfoRow } from '@/components/profile/InfoRow';
import { useAuth } from '@/context/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import {
  confirmEmailChange,
  ProfileApiError,
  requestEmailChange,
} from '@/services/profileApi';
import { verifyOtp } from '@/services/authApi';
import { validateOtp, validateOptionalEmail } from '@/utils/profileValidation';
import { Spacing } from '@/constants/theme';

type Step = 'idle' | 'otp';

export default function ContactDetailsScreen() {
  const { status, user, updateUser } = useAuth();
  const authenticated = status === 'authenticated' && Boolean(user);
  const { profile, refresh } = useProfile(authenticated);

  const [step, setStep] = useState<Step>('idle');
  const [newEmail, setNewEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; otp?: string }>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const startChange = async () => {
    if (busy) return;
    const emailProblem = validateOptionalEmail(newEmail);
    const pwProblem = !password ? 'Enter your current password to continue.' : null;
    setErrors({ email: emailProblem ?? undefined, password: pwProblem ?? undefined });
    if (emailProblem || pwProblem) return;
    if (newEmail.trim().toLowerCase() === (profile?.email || '').toLowerCase()) {
      setErrors({ email: 'This is already your account email address.' });
      return;
    }
    setBusy(true);
    setFormError(null);
    setNotice(null);
    try {
      await requestEmailChange(newEmail.trim(), password);
      setStep('otp');
      setNotice('We sent a 6-digit verification code to the new email address.');
    } catch (e) {
      setFormError(e instanceof ProfileApiError ? e.message : 'Could not send the verification code.');
    } finally {
      setBusy(false);
    }
  };

  const confirmChange = async () => {
    if (busy) return;
    const otpProblem = validateOtp(otp);
    if (otpProblem) {
      setErrors({ otp: otpProblem });
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      // Reuse the challenge-bound OTP pipeline: verify-otp issues a
      // single-use grant for purpose 'email_change', consumed by confirm.
      const { verificationGrant } = await verifyOtp(newEmail.trim(), otp.trim(), 'email_change');
      const updated = await confirmEmailChange(newEmail.trim(), verificationGrant, password);
      await updateUser({ email: updated });
      await refresh();
      setStep('idle');
      setNewEmail('');
      setPassword('');
      setOtp('');
      setNotice('Your email address has been updated.');
    } catch (e) {
      setFormError(
        e instanceof ProfileApiError || (e as { message?: string })?.message
          ? (e as Error).message
          : 'Could not verify the code. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const cancelChange = () => {
    setStep('idle');
    setOtp('');
    setErrors({});
    setFormError(null);
    setNotice(null);
  };

  return (
    <ProfileGate title="Email and Mobile" subtitle="Your contact details" authenticated={authenticated}>
      <ScreenContainer scroll>
        <PageHeader title="Email and Mobile" subtitle="Your contact details" showBack />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <AppCard padding="none" style={styles.cardPad}>
              <InfoRow
                label="Email address"
                value={profile?.email}
                hint={profile?.emailVerified ? 'Verified' : undefined}
              />
              <InfoRow
                label="Mobile number"
                value={profile?.mobile}
                hint={profile?.mobile ? (profile?.mobileVerified ? 'Verified' : 'Unverified') : undefined}
                showDivider={false}
              />
            </AppCard>

            {notice ? (
              <AppText variant="bodySecondary" color="success" align="center">
                {notice}
              </AppText>
            ) : null}
            {formError ? (
              <AppText variant="bodySecondary" color="error" align="center">
                {formError}
              </AppText>
            ) : null}

            {step === 'idle' ? (
              <AppCard padding="lg" style={styles.changeCard}>
                <AppText variant="cardTitle">Change email address</AppText>
                <AppText variant="bodySecondary" color="textSecondary">
                  We will send a verification code to the new address. Your email only changes after the
                  code is verified and your password is confirmed.
                </AppText>
                <AppInput
                  label="New email address"
                  required
                  value={newEmail}
                  onChangeText={(v) => {
                    setNewEmail(v);
                    setErrors((p) => ({ ...p, email: undefined }));
                  }}
                  error={errors.email}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="you@example.com"
                />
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
                <AppButton title={busy ? 'Sending…' : 'Send Verification Code'} onPress={() => void startChange()} loading={busy} fullWidth />
              </AppCard>
            ) : (
              <AppCard padding="lg" style={styles.changeCard}>
                <AppText variant="cardTitle">Verify new email</AppText>
                <AppText variant="bodySecondary" color="textSecondary">
                  Enter the 6-digit code sent to {newEmail.trim()}.
                </AppText>
                <AppInput
                  label="Verification code"
                  required
                  value={otp}
                  onChangeText={(v) => {
                    setOtp(v);
                    setErrors((p) => ({ ...p, otp: undefined }));
                  }}
                  error={errors.otp}
                  keyboardType="number-pad"
                  maxLength={6}
                  autoCapitalize="none"
                />
                <AppButton title={busy ? 'Verifying…' : 'Confirm Email Change'} onPress={() => void confirmChange()} loading={busy} fullWidth />
                <AppButton title="Cancel" variant="text" onPress={cancelChange} disabled={busy} />
              </AppCard>
            )}

            <AppCard padding="lg" style={styles.changeCard}>
              <AppText variant="cardTitle">Mobile number</AppText>
              <AppText variant="bodySecondary" color="textSecondary">
                Mobile number changes require SMS verification, which is not available in this version.
                Your registered mobile stays unchanged.
              </AppText>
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
  cardPad: {
    paddingHorizontal: Spacing.md,
  },
  changeCard: {
    gap: Spacing.md,
  },
});
