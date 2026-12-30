/** Traveller account & session contracts — mirror verified backend shapes. */

export type TravellerUser = {
  id: string;
  name?: string;
  email?: string;
  mobile?: string;
  /** Server-reported verification/status flags, when provided. */
  emailVerified?: boolean;
  status?: string;
};

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  /** Seconds until access token expiry, when the backend provides it. */
  expiresIn?: number;
};

export type AuthSession = {
  user: TravellerUser;
  tokens: TokenPair;
};

/** Structured auth error codes surfaced to the UI (never raw server internals). */
export type AuthErrorCode =
  | 'invalid_credentials'
  | 'invalid_input'
  | 'email_not_verified'
  | 'account_disabled'
  | 'rate_limited'
  | 'network_error'
  | 'server_error'
  | 'session_expired'
  | 'token_invalid'
  | 'token_expired'
  | 'auth_not_configured'
  | 'auth_unavailable'
  | 'unknown';

export class AuthError extends Error {
  code: AuthErrorCode;
  /** HTTP status when the error came from the API. */
  status?: number;
  /** Seconds to wait before retrying, for rate limits. */
  retryAfterSeconds?: number;

  constructor(code: AuthErrorCode, message: string, opts?: { status?: number; retryAfterSeconds?: number }) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    this.status = opts?.status;
    this.retryAfterSeconds = opts?.retryAfterSeconds;
  }
}

export type LoginInput = {
  email: string;
  password: string;
};

export type RegisterInput = {
  name: string;
  email: string;
  mobile?: string;
  password: string;
  /** Possession credential issued by verify-otp — required by the backend. */
  verificationGrant?: string;
};

export type PasswordResetInput = {
  token: string;
  password: string;
};
