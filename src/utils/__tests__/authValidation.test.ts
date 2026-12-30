import {
  isValidEmail,
  isValidMobile,
  passwordIssues,
  validateEmailOnly,
  validateLogin,
  validateRegister,
  validateResetPassword,
} from '@/utils/authValidation';

describe('isValidEmail', () => {
  it('accepts valid emails', () => {
    expect(isValidEmail('user@example.com')).toBe(true);
    expect(isValidEmail('  a.b+c@sub.domain.co  ')).toBe(true);
  });
  it('rejects invalid emails', () => {
    expect(isValidEmail('')).toBe(false);
    expect(isValidEmail('no-at-sign')).toBe(false);
    expect(isValidEmail('a@b')).toBe(false);
    expect(isValidEmail('a b@c.com')).toBe(false);
  });
});

describe('isValidMobile', () => {
  it('accepts Indian mobiles', () => {
    expect(isValidMobile('9876543210')).toBe(true);
    expect(isValidMobile('+91 98765 43210')).toBe(true);
    expect(isValidMobile('98765-43210')).toBe(true);
  });
  it('rejects invalid mobiles', () => {
    expect(isValidMobile('')).toBe(false);
    expect(isValidMobile('1234567890')).toBe(false); // starts with 1
    expect(isValidMobile('987654321')).toBe(false); // 9 digits
    expect(isValidMobile('98765432100')).toBe(false); // 11 digits
  });
});

describe('passwordIssues', () => {
  it('accepts a policy-compliant password', () => {
    expect(passwordIssues('Abcdef1x')).toEqual([]);
  });
  it('flags each missing requirement', () => {
    expect(passwordIssues('short')).toContain('At least 8 characters');
    expect(passwordIssues('alllowercase1')).toContain('At least one uppercase letter');
    expect(passwordIssues('ALLUPPERCASE1')).toContain('At least one lowercase letter');
    expect(passwordIssues('NoDigitsHere')).toContain('At least one number');
  });
});

describe('validateLogin', () => {
  it('requires email and password', () => {
    expect(validateLogin({ email: '', password: '' })).toEqual({
      email: 'Email is required',
      password: 'Password is required',
    });
  });
  it('rejects malformed email', () => {
    expect(validateLogin({ email: 'bad', password: 'x' }).email).toMatch(/valid email/);
  });
  it('accepts valid input', () => {
    expect(validateLogin({ email: 'a@b.com', password: 'pw' })).toEqual({});
  });
});

describe('validateRegister', () => {
  const base = {
    name: 'Test User',
    email: 'user@example.com',
    mobile: '9876543210',
    password: 'Abcdef1x',
    confirmPassword: 'Abcdef1x',
  };
  it('accepts a complete valid form', () => {
    expect(validateRegister(base)).toEqual({});
  });
  it('mobile is optional but validated when present', () => {
    expect(validateRegister({ ...base, mobile: '' })).toEqual({});
    expect(validateRegister({ ...base, mobile: '123' }).mobile).toBeTruthy();
  });
  it('flags password policy and mismatch', () => {
    const errors = validateRegister({ ...base, password: 'weak', confirmPassword: 'other' });
    expect(errors.password).toBeTruthy();
    expect(errors.confirmPassword).toBe('Passwords do not match');
  });
  it('requires name', () => {
    expect(validateRegister({ ...base, name: ' ' }).name).toBeTruthy();
  });
});

describe('validateEmailOnly / validateResetPassword', () => {
  it('validates email-only form', () => {
    expect(validateEmailOnly('')).toEqual({ email: 'Email is required' });
    expect(validateEmailOnly('ok@x.com')).toEqual({});
  });
  it('validates reset password pair', () => {
    expect(validateResetPassword('Abcdef1x', 'Abcdef1x')).toEqual({});
    expect(validateResetPassword('weak', 'weak').password).toBeTruthy();
    expect(validateResetPassword('Abcdef1x', 'nope').confirmPassword).toBeTruthy();
  });
});
