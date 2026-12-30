/**
 * Client-side auth input validation — usability only.
 * All auth decisions remain server-side; rules mirror the website policy
 * so valid existing accounts are never blocked by stricter client rules.
 */

export const PASSWORD_MIN_LENGTH = 8;

export type FieldErrors = Record<string, string>;

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** Indian mobile: optional +91, 10 digits starting 6-9. */
export function isValidMobile(mobile: string): boolean {
  const digits = mobile.replace(/[\s-]/g, '');
  return /^(\+91)?[6-9]\d{9}$/.test(digits);
}

/** Mirrors the server policy: 8+ chars, 1 uppercase, 1 lowercase, 1 number. */
export function passwordIssues(password: string): string[] {
  const issues: string[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) issues.push(`At least ${PASSWORD_MIN_LENGTH} characters`);
  if (!/[a-z]/.test(password)) issues.push('At least one lowercase letter');
  if (!/[A-Z]/.test(password)) issues.push('At least one uppercase letter');
  if (!/\d/.test(password)) issues.push('At least one number');
  return issues;
}

export function validateLogin(input: { email: string; password: string }): FieldErrors {
  const errors: FieldErrors = {};
  const email = input.email.trim();
  if (!email) errors.email = 'Email is required';
  else if (!isValidEmail(email)) errors.email = 'Enter a valid email address';
  if (!input.password) errors.password = 'Password is required';
  return errors;
}

export function validateRegister(input: {
  name: string;
  email: string;
  mobile?: string;
  password: string;
  confirmPassword: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.name.trim()) errors.name = 'Full name is required';
  const email = input.email.trim();
  if (!email) errors.email = 'Email is required';
  else if (!isValidEmail(email)) errors.email = 'Enter a valid email address';
  if (input.mobile?.trim() && !isValidMobile(input.mobile)) {
    errors.mobile = 'Enter a valid 10-digit mobile number';
  }
  const issues = passwordIssues(input.password);
  if (!input.password) errors.password = 'Password is required';
  else if (issues.length > 0) errors.password = issues.join(' · ');
  if (input.confirmPassword !== input.password) errors.confirmPassword = 'Passwords do not match';
  return errors;
}

export function validateEmailOnly(email: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!email.trim()) errors.email = 'Email is required';
  else if (!isValidEmail(email)) errors.email = 'Enter a valid email address';
  return errors;
}

export function validateResetPassword(password: string, confirmPassword: string): FieldErrors {
  const errors: FieldErrors = {};
  const issues = passwordIssues(password);
  if (!password) errors.password = 'Password is required';
  else if (issues.length > 0) errors.password = issues.join(' · ');
  if (confirmPassword !== password) errors.confirmPassword = 'Passwords do not match';
  return errors;
}
