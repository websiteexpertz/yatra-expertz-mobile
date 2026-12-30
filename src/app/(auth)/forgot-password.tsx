import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { AuthErrorMessage, authErrorMessage } from '@/components/auth/AuthErrorMessage';
import { AuthHeader } from '@/components/auth/AuthHeader';
import { MockModeNotice } from '@/components/auth/MockModeNotice';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { IconButton } from '@/components/ui/IconButton';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useAuth } from '@/context/AuthContext';
import { sendOtp } from '@/services/authApi';
import { setAuthDraft } from '@/services/authDraft';
import { validateEmailOnly, type FieldErrors } from '@/utils/authValidation';
import { Spacing } from '@/constants/theme';

export default function ForgotPasswordScreen() {
  const { mockAuth } = useAuth();
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const fieldErrors = validateEmailOnly(email);
    setErrors(fieldErrors);
    setError(null);
    if (Object.keys(fieldErrors).length > 0) return;

    setSubmitting(true);
    try {
      if (!mockAuth) await sendOtp(email.trim(), 'reset_password');
      setAuthDraft({ email: email.trim(), purpose: 'reset_password' });
      router.push(`/verify-otp?purpose=reset_password&email=${encodeURIComponent(email.trim())}`);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer scroll padded={false} edges={['left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.body}>
          <View style={styles.topRow}>
            <IconButton icon="back" accessibilityLabel="Go back" onPress={() => router.back()} />
            <View style={styles.topSpacer} />
          </View>
          <AuthHeader
            title="Forgot Password"
            subtitle="Enter your registered email — we'll send a verification code"
          />
          {mockAuth ? <MockModeNotice /> : null}

          <View style={styles.form}>
            <AppInput
              label="Email Address"
              required
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
              error={errors.email}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              editable={!submitting}
            />

            <AuthErrorMessage error={error} />

            <AppButton
              title="Send Code"
              onPress={handleSubmit}
              loading={submitting}
              disabled={submitting}
              fullWidth
            />

            <AppText variant="bodySecondary" color="textSecondary" align="center">
              Remembered it?{' '}
              <AppText
                variant="bodySecondary"
                color="primary"
                style={styles.link}
                onPress={() => router.back()}>
                Back to Sign In
              </AppText>
            </AppText>
          </View>
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.xl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  topSpacer: {
    flex: 1,
  },
  form: {
    gap: Spacing.lg,
  },
  link: {
    fontWeight: '600',
  },
});
