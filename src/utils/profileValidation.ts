/**
 * Phase 13 — client-side validation for profile & account forms.
 * Mirrors (never replaces) server-side validation; the backend remains
 * authoritative.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateName(raw: string): string | null {
  const name = raw.trim();
  if (!name) return 'Full name is required.';
  if (name.length < 2) return 'Name must be at least 2 characters.';
  if (name.length > 80) return 'Name must be 80 characters or fewer.';
  return null;
}

export function validateOptionalEmail(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (!EMAIL_RE.test(v)) return 'Enter a valid email address.';
  return null;
}

export function validateOtp(raw: string): string | null {
  const v = raw.trim();
  if (!/^\d{6}$/.test(v)) return 'Enter the 6-digit verification code.';
  return null;
}

/** Existing approved password policy: ≥8 chars, upper, lower, number. */
export function validateNewPassword(pw: string): string | null {
  if (pw.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Z]/.test(pw)) return 'Password must contain an uppercase letter.';
  if (!/[a-z]/.test(pw)) return 'Password must contain a lowercase letter.';
  if (!/[0-9]/.test(pw)) return 'Password must contain a number.';
  return null;
}

export function validatePinCode(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (!/^\d{6}$/.test(v.replace(/\s/g, ''))) return 'Enter a valid 6-digit PIN code.';
  return null;
}

export function validateAlternateContact(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (!/^[+\d][\d\s-]{7,14}$/.test(v)) return 'Enter a valid contact number.';
  return null;
}
