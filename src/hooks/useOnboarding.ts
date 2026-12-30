import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

/**
 * Local, non-sensitive onboarding completion flag.
 * Not a credential — AsyncStorage is appropriate (SecureStore is for secrets).
 */
const STORAGE_KEY = 'yatraexpertz.onboarding.completed.v1';

export type OnboardingStatus = 'loading' | 'completed' | 'pending';

let cached: boolean | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function toStatus(value: boolean | null): OnboardingStatus {
  if (value === null) return 'loading';
  return value ? 'completed' : 'pending';
}

export async function readOnboardingCompleted(): Promise<boolean> {
  if (cached !== null) return cached;
  try {
    cached = (await AsyncStorage.getItem(STORAGE_KEY)) === 'true';
  } catch {
    // Storage failure must never trap the user — assume completed.
    cached = true;
  }
  return cached;
}

export async function completeOnboarding(): Promise<void> {
  cached = true;
  emit();
  try {
    await AsyncStorage.setItem(STORAGE_KEY, 'true');
  } catch {
    // Non-fatal: in-memory flag still routes correctly this session.
  }
}

/** Development/testing helper — clears the persisted flag. */
export async function resetOnboarding(): Promise<void> {
  cached = false;
  emit();
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // Non-fatal.
  }
}

export function useOnboardingStatus(): OnboardingStatus {
  const [status, setStatus] = useState<OnboardingStatus>(() => toStatus(cached));

  useEffect(() => {
    const update = () => setStatus(toStatus(cached));
    listeners.add(update);
    void readOnboardingCompleted().then(update);
    return () => {
      listeners.delete(update);
    };
  }, []);

  return status;
}
