import { StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { AuthError } from '@/types/auth';
import { Colors, Radius, Spacing } from '@/constants/theme';

/** Maps auth error codes to safe, user-friendly messages. */
export function authErrorMessage(err: unknown): string {
  if (err instanceof AuthError) {
    switch (err.code) {
      case 'invalid_credentials':
        return 'Incorrect email or password. Please try again.';
      case 'email_not_verified':
        return 'Please verify your email before signing in.';
      case 'account_disabled':
        return 'This account is deactivated. Please contact support.';
      case 'rate_limited':
        return err.retryAfterSeconds
          ? `Too many attempts. Please try again in ${Math.ceil(err.retryAfterSeconds / 60)} minute(s).`
          : 'Too many attempts. Please wait a moment and try again.';
      case 'network_error':
        return 'No connection. Check your internet and try again.';
      case 'server_error':
        return 'Something went wrong on our side. Please try again later.';
      case 'session_expired':
        return 'Your session has expired. Please sign in again.';
      case 'token_invalid':
      case 'token_expired':
        return 'This verification link or code is invalid or has expired.';
      case 'auth_not_configured':
        return 'Sign-in is not connected to a backend yet.';
      case 'auth_unavailable':
        return 'Authentication is temporarily unavailable.';
      case 'invalid_input':
        return err.message || 'Please check the details you entered.';
      default:
        return 'Something went wrong. Please try again.';
    }
  }
  return 'Something went wrong. Please try again.';
}

export function AuthErrorMessage({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <AppIcon name="error" size={16} color={Colors.error} />
      <AppText variant="bodySecondary" color="error" style={styles.text}>
        {error}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.errorBackground,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  text: {
    flex: 1,
  },
});
