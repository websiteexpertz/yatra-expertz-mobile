import { apiRequest, ApiRequestError } from '@/services/apiClient';
import { isAuthApiEnabled } from '@/config/environment';
import { AuthError, type LoginInput, type RegisterInput, type TokenPair, type TravellerUser } from '@/types/auth';
import { saveRefreshToken, saveSessionMeta } from '@/services/tokenStorage';
import { Platform } from 'react-native';

/**
 * Traveller auth API — contracts verified against the hardened isolated
 * backend (Phase 7B.5A):
 *
 *   POST /api/user/login          { email, password, role:'user', devicePlatform, deviceName }
 *   POST /api/auth/send-otp       { email, purpose: 'signup'|'login'|'reset_password' }
 *   POST /api/auth/verify-otp     { email, otp, purpose }
 *                                 → { verificationGrant } (possession credential)
 *   POST /api/auth/signup         { email, password, name?, role:'user', devicePlatform,
 *                                   deviceName, verificationGrant }
 *   POST /api/auth/reset-password { email, password, accountType:'user', verificationGrant }
 *   POST /api/user/refresh        { refreshToken, devicePlatform, deviceName }
 *   POST /api/user/logout         Bearer + { refreshToken }  (or ?all=true)
 *   GET  /api/user/profile        Bearer → { user, profile }
 *   GET  /api/user/sessions       Bearer
 *
 * Native clients are detected server-side via X-Client-Platform / Bearer,
 * which makes the API return tokens in the JSON body.
 */

const DEVICE_PLATFORM = Platform.OS === 'ios' ? 'IOS' : Platform.OS === 'android' ? 'ANDROID' : 'WEB';
const DEVICE_NAME = 'Yatra Expertz Mobile';

function deviceMeta() {
  return { devicePlatform: DEVICE_PLATFORM, deviceName: DEVICE_NAME };
}

function requireAuth(): void {
  if (!isAuthApiEnabled()) {
    throw new AuthError('auth_not_configured', 'Sign-in is not connected to a backend yet.');
  }
}

type ApiEnvelope = {
  success?: boolean;
  error?: string;
  code?: string;
  message?: string;
};

function mapError(err: unknown): AuthError {
  if (err instanceof AuthError) return err;
  if (err instanceof ApiRequestError) {
    const { status, data, retryAfterSeconds } = err;
    const code = (data as ApiEnvelope | null)?.code;
    const message = err.message;

    if (status === 429 || code === 'RATE_LIMIT_EXCEEDED' || code === 'REFRESH_IN_PROGRESS') {
      return new AuthError('rate_limited', message, { status, retryAfterSeconds });
    }
    if (code === 'TOKEN_REPLAY_DETECTED' || code === 'SESSION_REVOKED' || code === 'INVALID_REFRESH_TOKEN') {
      return new AuthError('session_expired', message, { status });
    }
    if (code === 'ACCOUNT_DISABLED' || /deactivated|suspended/i.test(message)) {
      return new AuthError('account_disabled', message, { status });
    }
    if (status === 401) {
      if (/password|credential/i.test(message)) return new AuthError('invalid_credentials', message, { status });
      return new AuthError('session_expired', message, { status });
    }
    if (status === 403) return new AuthError('account_disabled', message, { status });
    if (status === 400 || status === 404) return new AuthError('invalid_input', message, { status });
    if (status >= 500) return new AuthError('server_error', 'Server error. Please try again later.', { status });
    return new AuthError('unknown', message, { status });
  }
  return new AuthError('network_error', 'Network request failed. Check your connection.');
}

function requireTokens(data: unknown): TokenPair {
  const d = data as { accessToken?: string; refreshToken?: string; expiresIn?: number };
  if (!d?.accessToken || !d?.refreshToken) {
    throw new AuthError('server_error', 'Unexpected authentication response.');
  }
  return { accessToken: d.accessToken, refreshToken: d.refreshToken, expiresIn: d.expiresIn };
}

function requireUser(data: unknown): TravellerUser {
  const d = data as { user?: { id?: string; email?: string; name?: string; mobile?: string } };
  const u = d?.user;
  if (!u?.id) throw new AuthError('server_error', 'Unexpected authentication response.');
  return { id: String(u.id), email: u.email, name: u.name, mobile: u.mobile, status: 'active' };
}

async function persistSession(tokens: TokenPair): Promise<void> {
  await saveRefreshToken(tokens.refreshToken);
  await saveSessionMeta();
}

export async function login(input: LoginInput): Promise<{ user: TravellerUser; tokens: TokenPair }> {
  requireAuth();
  try {
    const res = await apiRequest<unknown>('/api/user/login', {
      method: 'POST',
      body: { email: input.email.trim(), password: input.password, role: 'user', ...deviceMeta() },
      headers: { 'X-Client-Platform': DEVICE_PLATFORM },
    });
    const tokens = requireTokens(res.data);
    const user = requireUser(res.data);
    await persistSession(tokens);
    return { user, tokens };
  } catch (err) {
    throw mapError(err);
  }
}

export async function signup(input: RegisterInput): Promise<{ user: TravellerUser; tokens: TokenPair }> {
  requireAuth();
  if (!input.verificationGrant) {
    throw new AuthError('invalid_input', 'OTP verification is required before creating your account.');
  }
  try {
    const res = await apiRequest<unknown>('/api/auth/signup', {
      method: 'POST',
      body: {
        email: input.email.trim(),
        password: input.password,
        name: input.name.trim(),
        role: 'user',
        verificationGrant: input.verificationGrant,
        ...deviceMeta(),
      },
      headers: { 'X-Client-Platform': DEVICE_PLATFORM },
    });
    const tokens = requireTokens(res.data);
    const user = requireUser(res.data);
    await persistSession(tokens);
    return { user, tokens };
  } catch (err) {
    throw mapError(err);
  }
}

export type OtpPurpose = 'signup' | 'login' | 'reset_password' | 'email_change';

export type VerifyOtpResult = {
  /** Possession credential required by signup / reset-password. Memory-only
   *  on the client — never persist it. */
  verificationGrant: string;
  grantExpiresIn?: number;
};

export async function sendOtp(email: string, purpose: OtpPurpose): Promise<{ expiresIn?: number }> {
  requireAuth();
  try {
    const res = await apiRequest<{ expiresIn?: number }>('/api/auth/send-otp', {
      method: 'POST',
      body: { email: email.trim(), purpose },
    });
    return { expiresIn: res.data?.expiresIn };
  } catch (err) {
    throw mapError(err);
  }
}

export async function verifyOtp(email: string, otp: string, purpose: OtpPurpose): Promise<VerifyOtpResult> {
  requireAuth();
  try {
    const res = await apiRequest<{ verificationGrant?: string; grantExpiresIn?: number }>(
      '/api/auth/verify-otp',
      { method: 'POST', body: { email: email.trim(), otp, purpose } },
    );
    const grant = res.data?.verificationGrant;
    if (!grant || typeof grant !== 'string') {
      throw new AuthError('server_error', 'Unexpected verification response.');
    }
    return { verificationGrant: grant, grantExpiresIn: res.data?.grantExpiresIn };
  } catch (err) {
    throw mapError(err);
  }
}

export async function resetPassword(
  email: string,
  password: string,
  verificationGrant: string,
): Promise<void> {
  requireAuth();
  if (!verificationGrant) {
    throw new AuthError('invalid_input', 'OTP verification is required before resetting your password.');
  }
  try {
    await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: { email: email.trim(), password, accountType: 'user', verificationGrant },
    });
  } catch (err) {
    throw mapError(err);
  }
}

/**
 * GET /api/user/profile — the ONLY trusted source of current identity.
 * A cached profile is never proof of authentication; callers must use the
 * access token returned by a successful refresh exchange.
 */
export async function fetchProfile(accessToken: string): Promise<TravellerUser> {
  requireAuth();
  try {
    const res = await apiRequest<{
      user?: { id?: string; email?: string; mobile?: string; mobileVerified?: boolean; isActive?: boolean; role?: string };
      profile?: { name?: string; profileImage?: string };
    }>('/api/user/profile', { token: accessToken });
    const u = res.data?.user;
    if (!u?.id) throw new AuthError('server_error', 'Unexpected profile response.');
    return {
      id: String(u.id),
      email: u.email,
      name: res.data?.profile?.name || undefined,
      mobile: u.mobile || undefined,
      status: u.isActive === false ? 'inactive' : 'active',
    };
  } catch (err) {
    throw mapError(err);
  }
}

export async function refreshTokens(refreshToken: string): Promise<TokenPair> {
  requireAuth();
  try {
    const res = await apiRequest<unknown>('/api/user/refresh', {
      method: 'POST',
      body: { refreshToken, ...deviceMeta() },
      headers: { 'X-Client-Platform': DEVICE_PLATFORM },
    });
    const tokens = requireTokens(res.data);
    await persistSession(tokens);
    return tokens;
  } catch (err) {
    throw mapError(err);
  }
}

export async function logout(accessToken: string | null, refreshToken: string | null): Promise<'revoked' | 'local-only'> {
  if (!isAuthApiEnabled() || !accessToken) return 'local-only';
  try {
    await apiRequest('/api/user/logout', {
      method: 'POST',
      token: accessToken,
      body: refreshToken ? { refreshToken } : {},
    });
    return 'revoked';
  } catch {
    // Local credentials are still cleared by the caller — report honestly.
    return 'local-only';
  }
}

export async function logoutAll(accessToken: string): Promise<boolean> {
  if (!isAuthApiEnabled()) return false;
  try {
    await apiRequest('/api/user/logout?all=true', { method: 'POST', token: accessToken });
    return true;
  } catch {
    return false;
  }
}
