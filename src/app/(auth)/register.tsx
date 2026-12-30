import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { AuthErrorMessage, authErrorMessage } from '@/components/auth/AuthErrorMessage';
import { AuthHeader } from '@/components/auth/AuthHeader';
import { MockModeNotice } from '@/components/auth/MockModeNotice';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { PasswordStrength } from '@/components/auth/PasswordStrength';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { IconButton } from '@/components/ui/IconButton';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useAuth } from '@/context/AuthContext';
import { sendOtp } from '@/services/authApi';
import { setAuthDraft } from '@/services/authDraft';
import { validateRegister, type FieldErrors } from '@/utils/authValidation';
import { Colors, Spacing } from '@/constants/theme';

const TERMS_URL = 'https://www.yatraexpertz.com/terms-and-conditions';
const PRIVACY_URL = 'https://www.yatraexpertz.com/privacy-policy';

export default function RegisterScreen() {
  const { mockAuth } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const fieldErrors = validateRegister({ name, email, mobile, password, confirmPassword: confirm });
    if (!consent) fieldErrors.consent = 'Please accept the Terms and Privacy Policy';
    setErrors(fieldErrors);
    setError(null);
    if (Object.keys(fieldErrors).length > 0) return;

    setSubmitting(true);
    try {
      if (mockAuth) {
        // Dev-only mock: still exercise the OTP screen; verify-otp completes
        // the local session without a server round-trip.
        setAuthDraft({
          name: name.trim(),
          email: email.trim(),
          mobile: mobile.trim() || undefined,
          password,
        });
        router.push(`/verify-otp?purpose=signup&email=${encodeURIComponent(email.trim())}`);
        return;
      }
      // Backend requires OTP verification before signup completes.
      await sendOtp(email.trim(), 'signup');
      setAuthDraft({ name: name.trim(), email: email.trim(), mobile: mobile.trim() || undefined, password });
      router.push(`/verify-otp?purpose=signup&email=${encodeURIComponent(email.trim())}`);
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
          <AuthHeader title="Create Account" subtitle="Join Yatra Expertz — Har Yatra Banaye Yadgaar" />
          {mockAuth ? <MockModeNotice /> : null}

          <View style={styles.form}>
            <AppInput
              label="Full Name"
              required
              placeholder="Your full name"
              value={name}
              onChangeText={setName}
              error={errors.name}
              autoComplete="name"
              textContentType="name"
              editable={!submitting}
            />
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
            <AppInput
              label="Mobile Number"
              placeholder="10-digit mobile number"
              value={mobile}
              onChangeText={setMobile}
              error={errors.mobile}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              editable={!submitting}
            />
            <PasswordInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              autoComplete="new-password"
              textContentType="newPassword"
            />
            <PasswordStrength password={password} />
            <PasswordInput
              label="Confirm Password"
              value={confirm}
              onChangeText={setConfirm}
              error={errors.confirmPassword}
              autoComplete="new-password"
              textContentType="newPassword"
            />

            <Pressable
              onPress={() => setConsent((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: consent }}
              accessibilityLabel="Agree to Terms and Privacy Policy"
              style={styles.consentRow}>
              <View style={[styles.checkbox, consent && styles.checkboxOn]}>
                {consent ? <AppIcon name="check" size={14} color={Colors.textOnPrimary} /> : null}
              </View>
              <AppText variant="bodySecondary" color="textSecondary" style={styles.consentText}>
                I agree to the{' '}
                <AppText
                  variant="bodySecondary"
                  color="primary"
                  onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)}>
                  Terms
                </AppText>{' '}
                and{' '}
                <AppText
                  variant="bodySecondary"
                  color="primary"
                  onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)}>
                  Privacy Policy
                </AppText>
              </AppText>
            </Pressable>
            {errors.consent ? (
              <AppText variant="caption" color="error">{errors.consent}</AppText>
            ) : null}

            <AuthErrorMessage error={error} />

            <AppButton
              title="Send Verification Code"
              onPress={handleSubmit}
              loading={submitting}
              disabled={submitting}
              fullWidth
            />

            <View style={styles.linksRow}>
              <AppText variant="bodySecondary" color="textSecondary">
                Already have an account?{' '}
              </AppText>
              <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={8}>
                <AppText variant="bodySecondary" color="primary" style={styles.link}>
                  Sign In
                </AppText>
              </Pressable>
            </View>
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
    gap: Spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  topSpacer: {
    flex: 1,
  },
  form: {
    gap: Spacing.md,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxOn: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  consentText: {
    flex: 1,
  },
  linksRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  link: {
    fontWeight: '600',
  },
});
