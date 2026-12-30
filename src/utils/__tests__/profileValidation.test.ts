import {
  validateAlternateContact,
  validateName,
  validateNewPassword,
  validateOptionalEmail,
  validateOtp,
  validatePinCode,
} from '@/utils/profileValidation';

describe('profileValidation', () => {
  describe('validateName', () => {
    it('rejects empty and too-short names', () => {
      expect(validateName('')).toBeTruthy();
      expect(validateName('   ')).toBeTruthy();
      expect(validateName('A')).toBeTruthy();
    });
    it('rejects overlong names', () => {
      expect(validateName('x'.repeat(81))).toBeTruthy();
    });
    it('accepts normal names', () => {
      expect(validateName('Priya Sharma')).toBeNull();
      expect(validateName('  Arjun  ')).toBeNull();
    });
  });

  describe('validateOptionalEmail', () => {
    it('allows empty (optional field)', () => {
      expect(validateOptionalEmail('')).toBeNull();
      expect(validateOptionalEmail('   ')).toBeNull();
    });
    it('rejects malformed addresses', () => {
      expect(validateOptionalEmail('not-an-email')).toBeTruthy();
      expect(validateOptionalEmail('a@b')).toBeTruthy();
    });
    it('accepts valid addresses', () => {
      expect(validateOptionalEmail('traveller@example.com')).toBeNull();
    });
  });

  describe('validateOtp', () => {
    it('requires exactly 6 digits', () => {
      expect(validateOtp('')).toBeTruthy();
      expect(validateOtp('12345')).toBeTruthy();
      expect(validateOtp('1234567')).toBeTruthy();
      expect(validateOtp('abcdef')).toBeTruthy();
      expect(validateOtp('123456')).toBeNull();
    });
  });

  describe('validateNewPassword', () => {
    it('enforces the approved password policy', () => {
      expect(validateNewPassword('short1A')).toBeTruthy();
      expect(validateNewPassword('alllowercase1')).toBeTruthy();
      expect(validateNewPassword('ALLUPPERCASE1')).toBeTruthy();
      expect(validateNewPassword('NoDigitsHere')).toBeTruthy();
      expect(validateNewPassword('Valid1Pass')).toBeNull();
    });
  });

  describe('validatePinCode', () => {
    it('allows empty and enforces 6 digits', () => {
      expect(validatePinCode('')).toBeNull();
      expect(validatePinCode('110001')).toBeNull();
      expect(validatePinCode('11001')).toBeTruthy();
      expect(validatePinCode('1100012')).toBeTruthy();
      expect(validatePinCode('abc123')).toBeTruthy();
    });
  });

  describe('validateAlternateContact', () => {
    it('allows empty and validates phone-like input', () => {
      expect(validateAlternateContact('')).toBeNull();
      expect(validateAlternateContact('+91 98765 43210')).toBeNull();
      expect(validateAlternateContact('123')).toBeTruthy();
      expect(validateAlternateContact('abc-def-gh')).toBeTruthy();
    });
  });
});
