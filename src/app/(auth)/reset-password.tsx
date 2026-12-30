import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { AuthErrorMessage, authErrorMessage } from '@/components/auth/AuthErrorMessage';
import { AuthHeader } from '@/components/auth/AuthHeader';
import { MockModeNotice } from '@/components/auth/MockModeNotice';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { PasswordStrength } from '@/components/auth/PasswordStrength';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { IconButton } from '@/components/ui/IconButton';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useAuth } from '@/context/AuthContext';
import { clearAuthDraft, getAuthDraft, hasLiveGrant } from '@/services/authDraft';
import { resetPassword as apiResetPassword } from '@/services/authApi';
import { validateResetPassword, type FieldErrors } from '@/utils/authValidation';
import { Colors, Radius, Spacing } from '@/constants/theme';

export default function ResetPasswordScreen() {
  const { mockAuth } = useAuth();
  const draft = getAuthDraft();
  const email = draft?.email ?? '';
  const verified = draft?.purpose === 'reset_password' && hasLiveGrant(draft);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async () => {
    const fieldErrors = validateResetPassword(password, confirm);
    setErrors(fieldErrors);
    setError(null);
    if (Object.keys(fieldErrors).length > 0) return;
    if (!email || !verified) {
      setError('Your reset session expired. Please request a new code.');
      return;
    }

    setSubmitting(true);
    try {
      // Real mode hits the hardened endpoint which requires the
      // verification grant issued by verify-otp and revokes all traveller
      // sessions server-side (confirmed contract).
      if (!mockAuth) await apiResetPassword(email, password, draft?.verificationGrant ?? '');
      clearAuthDraft();
      setDone(true);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <ScreenContainer scroll padded={false} edges={['left', 'right', 'bottom']}>
        <View style={styles.successBody}>
          <View style={styles.successIcon}>
            <AppIcon name="checkCircle" size={44} color={Colors.success} />
          </View>
          <AppText variant="pageTitle" align="center">
            Password Updated
          </AppText>
          <AppText variant="bodySecondary" color="textSecondary" align="center">
            {mockAuth
              ? 'Mock password reset complete — no real account was changed. Please sign in to continue.'
              : 'Your password has been reset successfully. All existing sessions were signed out — please sign in with your new password.'}
          </AppText>
          <AppButton title="Back to Sign In" onPress={() => router.replace('/login')} fullWidth />
        </View>
      </ScreenContainer>
    );
  }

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
          <AuthHeader title="Set New Password" subtitle={email ? `For ${email}` : undefined} />
          {mockAuth ? <MockModeNotice /> : null}

          {!verified ? (
            <View style={styles.expiredNotice}>
              <AppIcon name="warning" size={18} color={Colors.warning} />
              <AppText variant="bodySecondary" color="textSecondary" style={styles.expiredText}>
                No active reset session. Please verify a code first.
              </AppText>
            </View>
          ) : null}

          <View style={styles.form}>
            <PasswordInput
              label="New Password"
              value={password}
              onChangeText={setPassword}
              autoComplete="new-password"
              textContentType="newPassword"
            />
            <PasswordStrength password={password} />
            <PasswordInput
              label="Confirm New Password"
              value={confirm}
              onChangeText={setConfirm}
              error={errors.confirmPassword}
              autoComplete="new-password"
              textContentType="newPassword"
            />
            {errors.password ? (
              <AppText variant="caption" color="error">{errors.password}</AppText>
            ) : null}

            <AuthErrorMessage error={error} />

            <AppButton
              title="Reset Password"
              onPress={handleSubmit}
              loading={submitting}
              disabled={submitting || !verified}
              fullWidth
            />

            <AppText variant="bodySecondary" color="textSecondary" align="center">
              <AppText
                variant="bodySecondary"
                color="primary"
                style={styles.link}
                onPress={() => {
                  clearAuthDraft();
                  router.replace('/forgot-password');
                }}>
                Start over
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
  successBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.xl,
  },
  successIcon: {
    width: 88,
    height: 88,
    borderRadius: Radius.pill,
    backgroundColor: Colors.successBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expiredNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.warningBackground,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  expiredText: {
    flex: 1,
  },
  link: {
    fontWeight: '600',
  },
});
