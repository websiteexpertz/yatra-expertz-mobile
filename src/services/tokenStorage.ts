import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { getApiBaseUrl, getEnvironment } from '@/config/environment';

/**
 * Secure credential storage.
 *
 * - Refresh token → Expo SecureStore (Keychain/Keystore), namespaced per
 *   API origin so a session is never restored against a different backend.
 * - Access token → memory only (sessionManager); never persisted.
 * - Development namespace is separate from staging.
 * - No passwords, access tokens or recovery tokens are ever written here.
 */

const SECURE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

/** Non-sensitive, per-origin storage namespace (hash of API base URL). */
function namespace(): string {
  const env = getEnvironment();
  const base = env.apiBaseUrl ?? 'fixtures';
  // djb2 hash — stable, no crypto dependency needed for a namespace.
  let h = 5381;
  for (let i = 0; i < base.length; i++) h = ((h << 5) + h + base.charCodeAt(i)) >>> 0;
  return `${env.appEnv}-${h.toString(36)}`;
}

function refreshKey(): string {
  return `yatraexpertz.auth.refresh.${namespace()}`;
}

const META_KEY = 'yatraexpertz.auth.meta.v1';

export type StoredSessionMeta = {
  /** Epoch ms when the refresh token was issued/last rotated. */
  savedAt: number;
  /** API origin the session belongs to — restored sessions are rejected
   *  if the configured origin differs. */
  apiOrigin: string;
};

export async function saveRefreshToken(token: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(refreshKey(), token, SECURE_OPTIONS);
  } catch {
    // SecureStore failure must not crash auth; surface as unavailable.
    throw new Error('secure_storage_unavailable');
  }
}

export async function readRefreshToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(refreshKey());
  } catch {
    return null;
  }
}

export async function clearRefreshToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(refreshKey());
  } catch {
    // Best-effort — local logout must still proceed.
  }
}

/** Persist non-sensitive session metadata (origin binding + timestamp). */
export async function saveSessionMeta(): Promise<void> {
  const meta: StoredSessionMeta = {
    savedAt: Date.now(),
    apiOrigin: getApiBaseUrl(),
  };
  try {
    await AsyncStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // Non-fatal.
  }
}

export async function readSessionMeta(): Promise<StoredSessionMeta | null> {
  try {
    const raw = await AsyncStorage.getItem(META_KEY);
    return raw ? (JSON.parse(raw) as StoredSessionMeta) : null;
  } catch {
    return null;
  }
}

export async function clearSessionMeta(): Promise<void> {
  try {
    await AsyncStorage.removeItem(META_KEY);
  } catch {
    // Non-fatal.
  }
}

/** True when stored credentials belong to the currently configured origin. */
export function sessionMatchesOrigin(meta: StoredSessionMeta | null): boolean {
  if (!meta) return true; // legacy/missing meta — allow attempt, server decides
  return meta.apiOrigin === getApiBaseUrl();
}
