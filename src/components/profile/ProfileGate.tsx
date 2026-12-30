import type { ReactNode } from 'react';

import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { isProfileApiEnabled, isAuthApiEnabled } from '@/config/environment';

export type ProfileGateProps = {
  title: string;
  subtitle?: string;
  authenticated: boolean;
  loading?: boolean;
  children: ReactNode;
};

/**
 * Shared gate for account screens: loading → guest → unavailable → content.
 * The profile gate is independent — when EXPO_PUBLIC_PROFILE_DATA_SOURCE is
 * not 'api' (or auth is not api-backed), screens show an honest unavailable
 * state rather than fixture account data. Sign-in/sign-out safeguards are
 * never disabled by this gate.
 */
export function ProfileGate({ title, subtitle, authenticated, loading, children }: ProfileGateProps) {
  const profileEnabled = isProfileApiEnabled() && isAuthApiEnabled();

  if (loading) {
    return (
      <ScreenContainer scroll>
        <PageHeader title={title} subtitle={subtitle} showBack />
        <LoadingState label="Loading…" />
      </ScreenContainer>
    );
  }
  if (!authenticated) {
    return (
      <ScreenContainer scroll>
        <PageHeader title={title} subtitle={subtitle} showBack />
        <EmptyState
          icon="profile"
          title="Sign in to continue"
          message="Account details are private to your signed-in session."
        />
      </ScreenContainer>
    );
  }
  if (!profileEnabled) {
    return (
      <ScreenContainer scroll>
        <PageHeader title={title} subtitle={subtitle} showBack />
        <EmptyState
          icon="settings"
          title="Account services unavailable"
          message="Profile management is not connected to a backend in this build."
        />
      </ScreenContainer>
    );
  }
  return <>{children}</>;
}
