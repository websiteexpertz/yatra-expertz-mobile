import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { getApiBaseUrl, getEnvironment } from '@/config/environment';
import {
  fetchProfile,
  login as apiLogin,
  logout as apiLogout,
  refreshTokens as apiRefreshTokens,
  signup as apiSignup,
} from '@/services/authApi';
import {
  clearRefreshToken,
  clearSessionMeta,
  readRefreshToken,
  readSessionMeta,
  saveRefreshToken,
  saveSessionMeta,
  sessionMatchesOrigin,
} from '@/services/tokenStorage';
import {
  clearAccessSession,
  ensureAccessToken,
  getAccessToken,
  setAccessSession,
} from '@/services/sessionManager';
import { AuthError, type LoginInput, type RegisterInput, type TokenPair, type TravellerUser } from '@/types/auth';
import { cleanupTripDocumentCache } from '@/services/tripDocumentsApi';
import {
  cancelAllTripReminders,
  unregisterPushNotifications,
} from '@/services/pushNotifications';

/**
 * Central authentication state.
 *
 * Statuses: loading → guest | authenticated.
 * - access token: memory only (sessionManager)
 * - refresh token: SecureStore, origin+environment namespaced (tokenStorage)
 * - profile: non-sensitive cache in AsyncStorage used ONLY as a display
 *   hint — a cached profile is never proof of auth. Real session restore
 *   always performs the refresh exchange AND revalidates identity via
 *   GET /api/user/profile.
 *
 * Auth mode is an explicit data source (EXPO_PUBLIC_AUTH_DATA_SOURCE):
 * 'api' → real backend (mock can never activate — fail closed);
 * 'mock' → dev-only mock (__DEV__ + EXPO_PUBLIC_AUTH_MOCK=1 required);
 * unset → legacy behaviour (api catalog implies api auth, else mock flag).
 */

export type AuthStatus = 'loading' | 'guest' | 'authenticated';

const MOCK_REFRESH_TOKEN = '__dev_mock_session__';
const PROFILE_CACHE_KEY = 'yatraexpertz.auth.profile.v1';

type ProfileCache = { user: TravellerUser; apiOrigin: string };

export type AuthContextValue = {
  status: AuthStatus;
  user: TravellerUser | null;
  /** False when no approved backend is configured — auth UI shows an honest unavailable state. */
  authAvailable: boolean;
  /** True when dev-only mock auth is active. */
  mockAuth: boolean;
  /** True when a previous session restore failed due to network (recoverable). */
  restoreFailed: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  retryRestore: () => Promise<void>;
  /** Raw access token for authorized API calls (internal use). */
  getToken: () => string | null;
  /**
   * Merge a verified profile change into the canonical auth state and its
   * display cache — single source of truth, no competing profile state.
   */
  updateUser: (patch: Partial<TravellerUser>) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function cacheProfile(user: TravellerUser): Promise<void> {
  const entry: ProfileCache = { user, apiOrigin: getApiBaseUrl() };
  try {
    await AsyncStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Non-fatal.
  }
}

async function readCachedProfile(): Promise<TravellerUser | null> {
  try {
    const raw = await AsyncStorage.getItem(PROFILE_CACHE_KEY);
    if (!raw) return null;
    const entry = JSON.parse(raw) as ProfileCache;
    // Never restore a profile cached against a different API origin.
    if (entry.apiOrigin !== getApiBaseUrl()) return null;
    return entry.user ?? null;
  } catch {
    return null;
  }
}

async function clearCachedProfile(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PROFILE_CACHE_KEY);
  } catch {
    // Non-fatal.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const env = getEnvironment();
  const apiEnabled = env.authDataSource === 'api';
  const mockAuth = env.authDataSource === 'mock';

  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<TravellerUser | null>(null);
  const [restoreFailed, setRestoreFailed] = useState(false);
  const mounted = useRef(true);
  const initializing = useRef(false);

  const applySession = useCallback(async (u: TravellerUser, tokens: TokenPair) => {
    setAccessSession(tokens);
    setUser(u);
    setStatus('authenticated');
    await cacheProfile(u);
  }, []);

  const toGuest = useCallback(async (opts?: { preserveRestoreError?: boolean }) => {
    clearAccessSession();
    setUser(null);
    setStatus('guest');
    if (!opts?.preserveRestoreError) setRestoreFailed(false);
    // Keep stored refresh token on transient network failure? No — toGuest
    // is only called when session is definitively dead or on logout; both
    // clear credentials. Transient failures keep status guest + restoreFailed.
    await Promise.all([clearRefreshToken(), clearSessionMeta(), clearCachedProfile()]);
  }, []);

  const initialize = useCallback(async () => {
    if (initializing.current) return;
    initializing.current = true;
    try {
      if (!apiEnabled) {
        // Mock mode: restore only the explicit dev sentinel.
        if (mockAuth) {
          const stored = await readRefreshToken();
          if (stored === MOCK_REFRESH_TOKEN) {
            const cached = await readCachedProfile();
            if (cached) {
              setUser(cached);
              setStatus('authenticated');
              return;
            }
          }
        }
        setStatus('guest');
        return;
      }

      const stored = await readRefreshToken();
      if (!stored) {
        setStatus('guest');
        return;
      }
      const meta = await readSessionMeta();
      if (!sessionMatchesOrigin(meta)) {
        // Session belongs to a different backend — discard safely.
        await toGuest();
        return;
      }

      try {
        const tokens = await apiRefreshTokens(stored);
        // Real identity revalidation: the rotated access token must fetch a
        // valid current-user profile. A cached profile alone is NOT proof
        // of authentication.
        const freshUser = await fetchProfile(tokens.accessToken);
        await applySession(freshUser, tokens);
      } catch (err) {
        if (err instanceof AuthError && (err.code === 'session_expired' || err.code === 'account_disabled' || err.code === 'invalid_credentials')) {
          // Definitively dead session → clean guest state.
          await toGuest();
          return;
        }
        if (err instanceof AuthError && (err.code === 'network_error' || err.code === 'server_error' || err.code === 'rate_limited')) {
          // Transient failure — keep stored credentials, surface recoverable state.
          setRestoreFailed(true);
          setStatus('guest');
          return;
        }
        await toGuest();
      }
    } finally {
      initializing.current = false;
    }
  }, [apiEnabled, mockAuth, applySession, toGuest]);

  useEffect(() => {
    mounted.current = true;
    void initialize();
    return () => {
      mounted.current = false;
    };
  }, [initialize]);

  const login = useCallback(
    async (input: LoginInput) => {
      if (mockAuth) {
        // Dev-only mock: any well-formed credentials produce a demo session.
        const fakeUser: TravellerUser = {
          id: 'mock-user',
          name: input.email.split('@')[0] || 'Demo Traveller',
          email: input.email.trim(),
          status: 'active',
        };
        await applySession(fakeUser, { accessToken: 'mock-access', refreshToken: MOCK_REFRESH_TOKEN, expiresIn: 900 });
        // Persist mock sentinel so restore works within the dev session.
        await saveRefreshToken(MOCK_REFRESH_TOKEN);
        await saveSessionMeta();
        return;
      }
      const { user: u, tokens } = await apiLogin(input);
      await applySession(u, tokens);
    },
    [mockAuth, applySession]
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      if (mockAuth) {
        const fakeUser: TravellerUser = {
          id: 'mock-user',
          name: input.name.trim() || 'Demo Traveller',
          email: input.email.trim(),
          mobile: input.mobile,
          status: 'active',
        };
        await applySession(fakeUser, { accessToken: 'mock-access', refreshToken: MOCK_REFRESH_TOKEN, expiresIn: 900 });
        await saveRefreshToken(MOCK_REFRESH_TOKEN);
        await saveSessionMeta();
        return;
      }
      const { user: u, tokens } = await apiSignup(input);
      await applySession(u, tokens);
    },
    [mockAuth, applySession]
  );

  const logout = useCallback(async () => {
    // Phase 15 — revoke this device's push token and drop scheduled local
    // reminders BEFORE credentials are cleared, while the access token is
    // still valid. Both are best-effort and can never block logout.
    await unregisterPushNotifications().catch(() => undefined);
    await cancelAllTripReminders().catch(() => undefined);
    // Server revocation is best-effort; local credentials ALWAYS clear.
    const refresh = mockAuth ? null : await readRefreshToken();
    if (!mockAuth) {
      await apiLogout(getAccessToken(), refresh).catch(() => 'local-only' as const);
    }
    // Sweep any cached trip-document PDFs so a previous session's documents
    // can never surface for the next account on this device.
    await cleanupTripDocumentCache().catch(() => undefined);
    await toGuest();
  }, [mockAuth, toGuest]);

  const updateUser = useCallback(
    async (patch: Partial<TravellerUser>) => {
      setUser((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...patch };
        void cacheProfile(next);
        return next;
      });
    },
    []
  );

  const refreshSession = useCallback(async () => {
    if (mockAuth) return;
    if (!apiEnabled) throw new AuthError('auth_not_configured', 'No backend configured.');
    // rotateWithRetry already stores the rotated pair via setAccessSession.
    await ensureAccessToken(true);
    setRestoreFailed(false);
  }, [mockAuth, apiEnabled]);

  const retryRestore = useCallback(async () => {
    setRestoreFailed(false);
    setStatus('loading');
    await initialize();
  }, [initialize]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      authAvailable: apiEnabled || mockAuth,
      mockAuth,
      restoreFailed,
      login,
      register,
      logout,
      refreshSession,
      retryRestore,
      getToken: () => (mockAuth ? 'mock-access' : getAccessToken()),
      updateUser,
    }),
    [status, user, apiEnabled, mockAuth, restoreFailed, login, register, logout, refreshSession, retryRestore, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
