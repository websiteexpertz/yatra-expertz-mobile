/**
 * Central runtime environment & data-source configuration.
 *
 * Safety model (Phase 7 / 7B.7):
 * - Catalog content and authentication are INDEPENDENT data sources:
 *     EXPO_PUBLIC_DATA_SOURCE        → fixtures | api   (public catalog)
 *     EXPO_PUBLIC_AUTH_DATA_SOURCE   → mock | api      (traveller auth)
 * - A bare EXPO_PUBLIC_API_BASE_URL NEVER activates network integrations
 *   by itself — an explicit data-source selection is required.
 * - API mode additionally requires EXPO_PUBLIC_APP_ENV to be a
 *   non-production environment and the resolved origin to pass the
 *   allowlist below.
 * - Production origins are hard-rejected.
 * - Remote endpoints must be HTTPS; plain HTTP is allowed only for
 *   localhost development.
 * - Mock auth requires a __DEV__ build AND the explicit opt-in; when real
 *   API auth is selected, mock auth can never activate (fail closed).
 */

export type AppEnv = 'development' | 'staging' | 'production';
export type DataSourceMode = 'fixtures' | 'api';
export type AuthDataSource = 'mock' | 'api' | 'unavailable';

export type EnvironmentConfig = {
  appEnv: AppEnv;
  /** Catalog data source (public content). */
  dataSource: DataSourceMode;
  /** Accommodation catalog data source (hotels/homestays/luxury). */
  accommodationDataSource: DataSourceMode;
  /** Transportation data source (flights/buses/cabs/trains). */
  transportDataSource: DataSourceMode;
  /** Phase 10 — holiday packages catalog + enquiries. */
  packagesDataSource: DataSourceMode;
  /** Phase 10 — events & destination experiences catalog. */
  eventsDataSource: DataSourceMode;
  /** Phase 10 — offers & deals catalog. */
  offersDataSource: DataSourceMode;
  /** Phase 11 — My Trips authenticated history. */
  tripsDataSource: DataSourceMode;
  /** Phase 12 — Help & Support (FAQs, contact, tickets, feedback). */
  supportDataSource: DataSourceMode;
  /** Phase 13 — Profile & account management. */
  profileDataSource: DataSourceMode;
  /** Phase 14/17 — Cashfree payment execution (sandbox or production). */
  paymentDataSource: DataSourceMode;
  /** Phase 14/17 — resolved payment environment; null disables payments. */
  paymentEnv: 'sandbox' | 'production' | null;
  /** Phase 15 — push notification device registration. */
  notificationsDataSource: DataSourceMode;
  /** Resolved authentication mode. */
  authDataSource: AuthDataSource;
  /** Validated API base URL (origin + optional base path), or null. */
  apiBaseUrl: string | null;
  /** Human-readable reason when api mode was requested but rejected. */
  apiRejectionReason: string | null;
  /** True when fixture/mock auth may run (dev builds only, explicit flag). */
  authMockEnabled: boolean;
};

const PROD_ORIGINS = new Set([
  'https://www.yatraexpertz.com',
  'https://yatraexpertz.com',
  'https://api.yatraexpertz.com',
]);

/**
 * Explicit allowlist of remote API origins approved for non-production use.
 * Phase 7B.6 entries are the isolated-test HTTPS gateway on the dev
 * MacBook's LAN — HTTPS-only, certificate pinned by the local dev CA.
 * Never add production domains here.
 */
const ALLOWED_REMOTE_ORIGINS = new Set<string>([
  // 'https://staging-api.example.com', // add only when approved
  // Phase 7B.6 — isolated test gateway (regenerate if the LAN IP changes).
  'https://192.168.29.75:3443',
  'https://192.168.29.89:3443',
  'https://deepanshs-macbook-air.local:3443',
]);

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '10.0.2.2']);

function parseAppEnv(raw: string | undefined): AppEnv {
  if (raw === 'staging' || raw === 'production') return raw;
  return 'development';
}

function parseDataSource(raw: string | undefined): DataSourceMode {
  return raw === 'api' ? 'api' : 'fixtures';
}

function originOf(url: string): { origin: string; isLocal: boolean } | null {
  try {
    const u = new URL(url);
    const isLocal = LOCAL_HOSTS.has(u.hostname);
    return { origin: u.origin, isLocal };
  } catch {
    return null;
  }
}

function validateApiBaseUrl(
  raw: string | undefined,
  appEnv: AppEnv
): { url: string | null; reason: string | null } {
  if (!raw || !raw.trim()) {
    return { url: null, reason: 'EXPO_PUBLIC_API_BASE_URL is not set' };
  }
  const parsed = originOf(raw.trim());
  if (!parsed) {
    return { url: null, reason: 'EXPO_PUBLIC_API_BASE_URL is not a valid URL' };
  }
  const { origin, isLocal } = parsed;

  if (PROD_ORIGINS.has(origin)) {
    // Phase 17 — production origins are permitted ONLY in the production
    // app environment. In development/staging they remain rejected so a
    // dev build can never accidentally point at the live backend.
    if (appEnv === 'production') {
      return { url: raw.trim().replace(/\/+$/, ''), reason: null };
    }
    return { url: null, reason: `Production origin ${origin} is not permitted outside the production app environment` };
  }
  if (appEnv === 'production') {
    // Production builds may ONLY talk to approved production origins —
    // no LAN gateways, localhost or arbitrary hosts.
    return { url: null, reason: 'Production builds may only use approved production API origins' };
  }
  if (!isLocal && !ALLOWED_REMOTE_ORIGINS.has(origin)) {
    return { url: null, reason: `API origin ${origin} is not in the approved allowlist` };
  }
  // Remote endpoints must be HTTPS; plain HTTP is allowed only for local dev.
  if (!isLocal && !origin.startsWith('https://')) {
    return { url: null, reason: 'Remote API endpoints must use HTTPS' };
  }
  if (isLocal && !origin.startsWith('http')) {
    return { url: null, reason: 'Invalid local API URL scheme' };
  }
  return { url: raw.trim().replace(/\/+$/, ''), reason: null };
}

let cached: EnvironmentConfig | null = null;

/** Resolve environment once per process; safe to call anywhere. */
export function getEnvironment(): EnvironmentConfig {
  if (cached) return cached;

  const appEnv = parseAppEnv(process.env.EXPO_PUBLIC_APP_ENV);
  const dataSource = parseDataSource(process.env.EXPO_PUBLIC_DATA_SOURCE);
  const rawAuthSource = process.env.EXPO_PUBLIC_AUTH_DATA_SOURCE?.trim().toLowerCase();
  const mockFlagAllowed = __DEV__ && process.env.EXPO_PUBLIC_AUTH_MOCK === '1';

  // Auth source selection. Unset preserves the Phase-7 behaviour: an api
  // catalog implies api auth; the AUTH_MOCK flag implies mock auth.
  const authWantsApi =
    rawAuthSource === 'api' ||
    (rawAuthSource !== 'mock' && dataSource === 'api');
  const authWantsMock =
    !authWantsApi &&
    (rawAuthSource === 'mock' || (rawAuthSource !== 'api' && mockFlagAllowed));

  const catalogWantsApi = dataSource === 'api';
  const accommodationWantsApi =
    process.env.EXPO_PUBLIC_ACCOMMODATION_DATA_SOURCE?.trim().toLowerCase() === 'api';
  const transportWantsApi =
    process.env.EXPO_PUBLIC_TRANSPORT_DATA_SOURCE?.trim().toLowerCase() === 'api';
  const packagesWantsApi =
    process.env.EXPO_PUBLIC_PACKAGES_DATA_SOURCE?.trim().toLowerCase() === 'api';
  const eventsWantsApi =
    process.env.EXPO_PUBLIC_EVENTS_DATA_SOURCE?.trim().toLowerCase() === 'api';
  const offersWantsApi =
    process.env.EXPO_PUBLIC_OFFERS_DATA_SOURCE?.trim().toLowerCase() === 'api';
  const tripsWantsApi =
    process.env.EXPO_PUBLIC_TRIPS_DATA_SOURCE?.trim().toLowerCase() === 'api';
  const supportWantsApi =
    process.env.EXPO_PUBLIC_SUPPORT_DATA_SOURCE?.trim().toLowerCase() === 'api';
  const profileWantsApi =
    process.env.EXPO_PUBLIC_PROFILE_DATA_SOURCE?.trim().toLowerCase() === 'api';
  // Phase 14/17 — payment execution requires BOTH the api gate and an
  // explicit environment marker. 'sandbox' is honoured in any app env;
  // 'production' is honoured ONLY when EXPO_PUBLIC_APP_ENV=production, so
  // a dev/staging build can never be pointed at live payments. Anything
  // else (including unset) resolves to unavailable.
  const paymentWantsApi =
    process.env.EXPO_PUBLIC_PAYMENT_DATA_SOURCE?.trim().toLowerCase() === 'api';
  const paymentEnvRaw = process.env.EXPO_PUBLIC_PAYMENT_ENV?.trim().toLowerCase();
  const paymentEnv =
    paymentEnvRaw === 'sandbox'
      ? 'sandbox'
      : paymentEnvRaw === 'production' && appEnv === 'production'
        ? 'production'
        : null;
  const notificationsWantsApi =
    process.env.EXPO_PUBLIC_NOTIFICATIONS_DATA_SOURCE?.trim().toLowerCase() === 'api';
  const anyApiWanted =
    catalogWantsApi ||
    authWantsApi ||
    accommodationWantsApi ||
    transportWantsApi ||
    packagesWantsApi ||
    eventsWantsApi ||
    offersWantsApi ||
    tripsWantsApi ||
    supportWantsApi ||
    profileWantsApi ||
    paymentWantsApi ||
    notificationsWantsApi;

  let apiBaseUrl: string | null = null;
  let apiRejectionReason: string | null = null;

  if (anyApiWanted) {
    const result = validateApiBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL, appEnv);
    apiBaseUrl = result.url;
    apiRejectionReason = result.reason;
    if (!apiBaseUrl) {
      // Never silently fall back for an explicitly requested API.
      console.warn(`[env] API data source rejected: ${apiRejectionReason}`);
    }
  }

  let authDataSource: AuthDataSource;
  if (authWantsApi) {
    // Fail closed: a rejected API origin can NEVER degrade to mock auth.
    authDataSource = apiBaseUrl ? 'api' : 'unavailable';
  } else if (authWantsMock && mockFlagAllowed) {
    authDataSource = 'mock';
  } else {
    authDataSource = 'unavailable';
  }

  const accommodationDataSource: DataSourceMode = accommodationWantsApi
    ? apiBaseUrl
      ? 'api'
      : 'fixtures'
    : 'fixtures';

  const transportDataSource: DataSourceMode = transportWantsApi
    ? apiBaseUrl
      ? 'api'
      : 'fixtures'
    : 'fixtures';

  // Phase 10 — independent per-module gates, same fail-closed semantics.
  const phase10Source = (wants: boolean): DataSourceMode =>
    wants ? (apiBaseUrl ? 'api' : 'fixtures') : 'fixtures';
  const packagesDataSource = phase10Source(packagesWantsApi);
  const eventsDataSource = phase10Source(eventsWantsApi);
  const offersDataSource = phase10Source(offersWantsApi);
  const tripsDataSource = phase10Source(tripsWantsApi);
  const supportDataSource = phase10Source(supportWantsApi);
  const profileDataSource = phase10Source(profileWantsApi);
  const paymentDataSource: DataSourceMode =
    paymentWantsApi && paymentEnv ? (apiBaseUrl ? 'api' : 'fixtures') : 'fixtures';
  const notificationsDataSource: DataSourceMode = notificationsWantsApi
    ? apiBaseUrl
      ? 'api'
      : 'fixtures'
    : 'fixtures';

  cached = {
    appEnv,
    dataSource,
    accommodationDataSource,
    transportDataSource,
    packagesDataSource,
    eventsDataSource,
    offersDataSource,
    tripsDataSource,
    supportDataSource,
    profileDataSource,
    paymentDataSource,
    paymentEnv,
    notificationsDataSource,
    authDataSource,
    apiBaseUrl,
    apiRejectionReason,
    // Mock auth requires BOTH a dev build and the explicit opt-in flag.
    authMockEnabled: mockFlagAllowed,
  };
  return cached;
}

/** True when live (non-fixture) catalog APIs may be called. */
export function isApiEnabled(): boolean {
  const env = getEnvironment();
  return env.dataSource === 'api' && env.apiBaseUrl !== null;
}

/** True when traveller auth APIs may be called against the real backend. */
export function isAuthApiEnabled(): boolean {
  return getEnvironment().authDataSource === 'api';
}

/**
 * True when accommodation catalog/booking APIs may be called.
 * Independent of the general catalog source — Phase 8 may run accommodation
 * against the isolated backend while Home/Explore stay on fixtures.
 * Fail closed: a rejected origin degrades to fixtures, never to mock data
 * being presented as live.
 */
export function isAccommodationApiEnabled(): boolean {
  const env = getEnvironment();
  return env.accommodationDataSource === 'api' && env.apiBaseUrl !== null;
}

/**
 * True when transportation APIs (enquiries, cabs, railways) may be called.
 * Independent per-module gate — Phase 9 may run transport against the
 * isolated backend while other modules stay on fixtures.
 * Fail closed: a rejected origin degrades to fixtures.
 */
export function isTransportApiEnabled(): boolean {
  const env = getEnvironment();
  return env.transportDataSource === 'api' && env.apiBaseUrl !== null;
}

/** Phase 10 gates — packages, events/experiences and offers are independent. */
export function isPackagesApiEnabled(): boolean {
  const env = getEnvironment();
  return env.packagesDataSource === 'api' && env.apiBaseUrl !== null;
}

export function isEventsApiEnabled(): boolean {
  const env = getEnvironment();
  return env.eventsDataSource === 'api' && env.apiBaseUrl !== null;
}

export function isOffersApiEnabled(): boolean {
  const env = getEnvironment();
  return env.offersDataSource === 'api' && env.apiBaseUrl !== null;
}

/** Phase 11 gate — My Trips reads the authenticated traveller history APIs. */
export function isTripsApiEnabled(): boolean {
  const env = getEnvironment();
  return env.tripsDataSource === 'api' && env.apiBaseUrl !== null;
}

/** Phase 12 gate — Help & Support reads the support/FAQ/contact APIs. */
export function isSupportApiEnabled(): boolean {
  const env = getEnvironment();
  return env.supportDataSource === 'api' && env.apiBaseUrl !== null;
}

/**
 * Phase 13 gate — Profile & account management APIs. Independent of the
 * auth data source: profile features additionally require an authenticated
 * traveller session at call time. Fail closed — a rejected origin degrades
 * to honest unavailable states, never to fixture account data.
 */
export function isProfileApiEnabled(): boolean {
  const env = getEnvironment();
  return env.profileDataSource === 'api' && env.apiBaseUrl !== null;
}

/**
 * Phase 14/17 gate — Cashfree payment execution. Requires the explicit api
 * source AND a resolved payment environment (sandbox anywhere, production
 * only in production builds). Anything else keeps payments disabled.
 */
export function isPaymentApiEnabled(): boolean {
  const env = getEnvironment();
  return env.paymentDataSource === 'api' && env.apiBaseUrl !== null && env.paymentEnv !== null;
}

/** Resolved payment environment when payments are enabled, else null. */
export function getPaymentEnvironment(): 'sandbox' | 'production' | null {
  const env = getEnvironment();
  return isPaymentApiEnabled() ? env.paymentEnv : null;
}

/**
 * Phase 15 gate — push notification device registration. Independent of the
 * auth source: registration additionally requires an authenticated session
 * at call time. Fail closed — a rejected origin disables push entirely.
 */
export function isNotificationsApiEnabled(): boolean {
  const env = getEnvironment();
  return env.notificationsDataSource === 'api' && env.apiBaseUrl !== null;
}

/**
 * My Trips page size (development tuning). Defaults to 20; clamped to the
 * backend contract (enquiries ≤ 50, payments limit ≥ 5). Set
 * EXPO_PUBLIC_TRIPS_PAGE_SIZE=5 in .env to exercise Load More against the
 * small synthetic Phase 11 dataset on a physical device.
 */
export function tripsPageSize(): number {
  const raw = Number(process.env.EXPO_PUBLIC_TRIPS_PAGE_SIZE);
  if (!Number.isFinite(raw) || raw <= 0) return 20;
  return Math.min(50, Math.max(5, Math.floor(raw)));
}

/** Base URL for API calls, or '' when disabled (adapters must check isApiEnabled). */
export function getApiBaseUrl(): string {
  return getEnvironment().apiBaseUrl ?? '';
}

/** Test hook — clear the cached config between unit tests. */
export function __resetEnvironmentForTests(): void {
  cached = null;
}
