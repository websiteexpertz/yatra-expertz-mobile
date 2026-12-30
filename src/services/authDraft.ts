let draft: {
  name?: string;
  email: string;
  mobile?: string;
  password?: string;
  purpose?: 'signup' | 'reset_password';
  /** In-memory-only OTP verification grant (never persisted, never logged). */
  verificationGrant?: string;
  grantExpiresAt?: number;
} | null = null;

/**
 * In-memory handoff between auth screens (register → verify-otp → signup,
 * forgot → verify-otp → reset). Holds the password and verification grant
 * ONLY in memory — never in URLs, logs or persistent storage. Cleared after
 * use, on cancellation, on expiry, or when the verification identity or
 * purpose changes.
 */
export function setAuthDraft(value: typeof draft): void {
  draft = value;
}

export function getAuthDraft(): typeof draft {
  return draft;
}

/** True when the draft carries a live (unexpired) verification grant. */
export function hasLiveGrant(d: typeof draft): boolean {
  return Boolean(d?.verificationGrant && (!d.grantExpiresAt || Date.now() < d.grantExpiresAt));
}

export function clearAuthDraft(): void {
  draft = null;
}
