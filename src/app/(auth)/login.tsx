import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { AuthErrorMessage, authErrorMessage } from '@/components/auth/AuthErrorMessage';
import { AuthHeader } from '@/components/auth/AuthHeader';
import { MockModeNotice } from '@/components/auth/MockModeNotice';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useAuth } from '@/context/AuthContext';
import { validateLogin, type FieldErrors } from '@/utils/authValidation';
import { safeRedirectPath } from '@/utils/safeRedirect';
import { Spacing } from '@/constants/theme';

export default function LoginScreen() {
  const { login, status, mockAuth } = useAuth();
  const params = useLocalSearchParams<{ next?: string }>();
  const next = safeRedirectPath(Array.isArray(params.next) ? params.next[0] : params.next);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already authenticated → go to intended destination.
  useEffect(() => {
    if (status === 'authenticated') router.replace(next as never);
  }, [status, next]);

  const handleSubmit = async () => {
    const fieldErrors = validateLogin({ email, password });
    setErrors(fieldErrors);
    setError(null);
    if (Object.keys(fieldErrors).length > 0) return;
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      router.replace(next as never);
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
          <AuthHeader title="Welcome Back" subtitle="Sign in to your Yatra Expertz account" />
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
            <PasswordInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              error={errors.password}
              autoComplete="password"
              textContentType="password"
            />

            <Pressable
              onPress={() => router.push('/forgot-password')}
              accessibilityRole="button"
              accessibilityLabel="Forgot password"
              hitSlop={8}
              style={styles.forgot}>
              <AppText variant="bodySecondary" color="primary">
                Forgot Password?
              </AppText>
            </Pressable>

            <AuthErrorMessage error={error} />

            <AppButton
              title="Sign In"
              onPress={handleSubmit}
              loading={submitting}
              disabled={submitting}
              fullWidth
            />

            <View style={styles.linksRow}>
              <AppText variant="bodySecondary" color="textSecondary">
                New to Yatra Expertz?{' '}
              </AppText>
              <Pressable
                onPress={() => router.push('/register')}
                accessibilityRole="button"
                accessibilityLabel="Create account"
                hitSlop={8}>
                <AppText variant="bodySecondary" color="primary" style={styles.link}>
                  Create Account
                </AppText>
              </Pressable>
            </View>

            <AppButton
              title="Continue as Guest"
              variant="outline"
              onPress={() => router.replace('/')}
              disabled={submitting}
              fullWidth
            />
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
  form: {
    gap: Spacing.lg,
  },
  forgot: {
    alignSelf: 'flex-end',
    marginTop: -Spacing.sm,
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
