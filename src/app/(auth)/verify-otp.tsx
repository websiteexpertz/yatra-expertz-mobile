import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { AuthErrorMessage, authErrorMessage } from '@/components/auth/AuthErrorMessage';
import { AuthHeader } from '@/components/auth/AuthHeader';
import { MockModeNotice } from '@/components/auth/MockModeNotice';
import { VerificationCodeInput } from '@/components/auth/VerificationCodeInput';
import { AppButton } from '@/components/ui/AppButton';
import { AppText } from '@/components/ui/AppText';
import { IconButton } from '@/components/ui/IconButton';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useAuth } from '@/context/AuthContext';
import { sendOtp, verifyOtp, type OtpPurpose } from '@/services/authApi';
import { clearAuthDraft, getAuthDraft, hasLiveGrant, setAuthDraft } from '@/services/authDraft';
import { Spacing } from '@/constants/theme';

const RESEND_SECONDS = 60;

function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default function VerifyOtpScreen() {
  const { register, mockAuth } = useAuth();
  const params = useLocalSearchParams<{ purpose?: string; email?: string }>();
  const purpose = (firstParam(params.purpose) === 'reset_password' ? 'reset_password' : 'signup') as OtpPurpose;
  const emailParam = firstParam(params.email) ?? '';
  const draft = getAuthDraft();
  const email = purpose === 'signup' ? (draft?.email ?? emailParam) : (draft?.email ?? emailParam);

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resendIn, setResendIn] = useState(RESEND_SECONDS);
  const [resending, setResending] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Resend countdown — single interval, ticks down to zero.
  useEffect(() => {
    const t = setInterval(() => setResendIn((s) => (s > 0 ? s - 1 : s)), 1000);
    return () => clearInterval(t);
  }, []);

  const finishSignup = async () => {
    const d = getAuthDraft();
    if (!d?.password || !d.email || !hasLiveGrant(d)) {
      setError('Your registration session expired. Please start again.');
      return;
    }
    await register({
      name: d.name ?? '',
      email: d.email,
      mobile: d.mobile,
      password: d.password,
      verificationGrant: d.verificationGrant,
    });
    clearAuthDraft();
    router.replace('/');
  };

  const handleVerify = async () => {
    setError(null);
    if (code.length !== 6) {
      setError('Enter the 6-digit code');
      return;
    }
    setSubmitting(true);
    try {
      if (mockAuth) {
        // Dev-only mock: skip server OTP, complete the local flow.
        if (purpose === 'signup') await finishSignup();
        else {
          setAuthDraft({ email, purpose: 'reset_password' });
          router.replace('/reset-password');
        }
        return;
      }
      const result = await verifyOtp(email, code, purpose);
      // Possession grant: memory-only, bound to this email+purpose, expires
      // with the backend grant TTL. A resend supersedes it server-side, so
      // resend clears it locally too.
      const grantExpiresAt = result.grantExpiresIn
        ? Date.now() + result.grantExpiresIn * 1000
        : undefined;
      if (purpose === 'signup') {
        const d = getAuthDraft();
        setAuthDraft({
          name: d?.name,
          email,
          mobile: d?.mobile,
          password: d?.password,
          purpose: 'signup',
          verificationGrant: result.verificationGrant,
          grantExpiresAt,
        });
        await finishSignup();
      } else {
        setAuthDraft({
          email,
          purpose: 'reset_password',
          verificationGrant: result.verificationGrant,
          grantExpiresAt,
        });
        router.replace('/reset-password');
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      if (mounted.current) setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resendIn > 0 || resending) return;
    setResending(true);
    setError(null);
    try {
      if (!mockAuth) await sendOtp(email, purpose);
      // A new challenge supersedes any prior grant — drop it locally.
      const d = getAuthDraft();
      setAuthDraft({
        name: d?.name,
        email,
        mobile: d?.mobile,
        password: d?.password,
        purpose: purpose === 'reset_password' ? 'reset_password' : 'signup',
      });
      setResendIn(RESEND_SECONDS);
      setCode('');
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      if (mounted.current) setResending(false);
    }
  };

  const title = purpose === 'signup' ? 'Verify Your Email' : 'Reset Password';
  const subtitle =
    purpose === 'signup'
      ? `We sent a 6-digit code to ${email}`
      : `Enter the 6-digit code sent to ${email}`;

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
          <AuthHeader title={title} subtitle={subtitle} />
          {mockAuth ? <MockModeNotice /> : null}

          <View style={styles.form}>
            <VerificationCodeInput value={code} onChangeText={setCode} />
            <AuthErrorMessage error={error} />

            <AppButton
              title="Verify"
              onPress={handleVerify}
              loading={submitting}
              disabled={submitting || code.length !== 6}
              fullWidth
            />

            <View style={styles.resendRow}>
              <AppText variant="bodySecondary" color="textSecondary">
                Didn’t get the code?{' '}
              </AppText>
              <Pressable
                onPress={handleResend}
                disabled={resendIn > 0 || resending}
                accessibilityRole="button"
                accessibilityLabel="Resend verification code"
                hitSlop={8}>
                <AppText
                  variant="bodySecondary"
                  color={resendIn > 0 ? 'textMuted' : 'primary'}
                  style={styles.link}>
                  {resending ? 'Sending…' : resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend'}
                </AppText>
              </Pressable>
            </View>

            {purpose === 'signup' ? (
              <Pressable
                onPress={() => {
                  clearAuthDraft();
                  router.replace('/register');
                }}
                accessibilityRole="button"
                hitSlop={8}
                style={styles.centerLink}>
                <AppText variant="bodySecondary" color="textSecondary">
                  Wrong email? Start over
                </AppText>
              </Pressable>
            ) : null}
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
    gap: Spacing.lg,
    marginTop: Spacing.sm,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  link: {
    fontWeight: '600',
  },
  centerLink: {
    alignSelf: 'center',
  },
});
