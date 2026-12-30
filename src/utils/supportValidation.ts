/** Phase 12 — client-side validation for support forms. */

export const SUPPORT_LIMITS = {
  subjectMin: 4,
  subjectMax: 160,
  messageMin: 10,
  messageMax: 5000,
  replyMax: 5000,
  nameMax: 120,
  emailMax: 160,
  phoneMax: 20,
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Loose international phone check — digits, spaces, +, -, (), . allowed.
const PHONE_RE = /^[+()\-.\s\d]{7,20}$/;

export function validateSubject(value: string): string | null {
  const v = value.trim();
  if (v.length < SUPPORT_LIMITS.subjectMin) return 'Subject must be at least 4 characters.';
  if (v.length > SUPPORT_LIMITS.subjectMax) return 'Subject is too long.';
  return null;
}

export function validateMessage(value: string): string | null {
  const v = value.trim();
  if (v.length < SUPPORT_LIMITS.messageMin) return 'Please describe your issue (at least 10 characters).';
  if (v.length > SUPPORT_LIMITS.messageMax) return 'Message is too long.';
  return null;
}

export function validateReply(value: string): string | null {
  const v = value.trim();
  if (!v) return 'Reply cannot be empty.';
  if (v.length > SUPPORT_LIMITS.replyMax) return 'Reply is too long.';
  return null;
}

export function validateEmail(value: string): string | null {
  const v = value.trim();
  if (!v) return 'Email is required.';
  if (v.length > SUPPORT_LIMITS.emailMax || !EMAIL_RE.test(v)) return 'Enter a valid email address.';
  return null;
}

export function validatePhone(value: string): string | null {
  const v = value.trim();
  if (!v) return null; // mobile is optional
  if (v.length > SUPPORT_LIMITS.phoneMax || !PHONE_RE.test(v)) return 'Enter a valid mobile number.';
  return null;
}

export function validateName(value: string): string | null {
  const v = value.trim();
  if (!v) return 'Name is required.';
  if (v.length > SUPPORT_LIMITS.nameMax) return 'Name is too long.';
  return null;
}

export function validateRating(value: number | null): string | null {
  if (value === null || value < 1 || value > 5 || !Number.isInteger(value)) {
    return 'Please select a rating.';
  }
  return null;
}
