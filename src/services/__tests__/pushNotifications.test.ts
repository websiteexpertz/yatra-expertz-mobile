/* eslint-disable import/first -- jest.mock factories must precede imports */
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: null },
}));
jest.mock('expo-device', () => ({ isDevice: true }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3, HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ status: 'undetermined', canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[test]' })),
  addPushTokenListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
  setBadgeCountAsync: jest.fn(async () => true),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'local-id'),
}));
jest.mock('@/services/apiClient', () => ({ apiRequest: jest.fn() }));
jest.mock('@/services/sessionManager', () => ({ getAccessToken: jest.fn(() => null) }));

import {
  loginPathForNotification,
  notificationPathFromData,
  notificationPathRequiresAuth,
} from '@/services/pushNotifications';

describe('notificationPathFromData', () => {
  it('extracts a safe internal path from the url field', () => {
    expect(notificationPathFromData({ url: '/trip/booking%3Aabc123' })).toBe(
      '/trip/booking%3Aabc123'
    );
    expect(notificationPathFromData({ url: '/trips?section=payments' })).toBe(
      '/trips?section=payments'
    );
    expect(notificationPathFromData({ url: '/support/requests' })).toBe(
      '/support/requests'
    );
  });

  it('rejects missing, non-string and external urls', () => {
    expect(notificationPathFromData(null)).toBeNull();
    expect(notificationPathFromData(undefined)).toBeNull();
    expect(notificationPathFromData({})).toBeNull();
    expect(notificationPathFromData({ url: 42 })).toBeNull();
    expect(notificationPathFromData({ url: 'https://evil.com/trips' })).toBeNull();
    expect(notificationPathFromData({ url: '//evil.com' })).toBeNull();
  });

  it('rejects paths outside the route allowlist', () => {
    expect(notificationPathFromData({ url: '/admin' })).toBeNull();
    expect(notificationPathFromData({ url: '/account/preferences' })).toBe(
      '/account/preferences'
    );
  });
});

describe('notificationPathRequiresAuth', () => {
  it('marks traveller-owned routes as auth-required', () => {
    expect(notificationPathRequiresAuth('/trip/booking%3Aabc')).toBe(true);
    expect(notificationPathRequiresAuth('/trips')).toBe(true);
    expect(notificationPathRequiresAuth('/account/preferences')).toBe(true);
    expect(notificationPathRequiresAuth('/support/requests')).toBe(true);
  });

  it('leaves public routes open', () => {
    expect(notificationPathRequiresAuth('/explore')).toBe(false);
    expect(notificationPathRequiresAuth('/hotels')).toBe(false);
  });
});

describe('loginPathForNotification', () => {
  it('builds a login redirect preserving the destination', () => {
    expect(loginPathForNotification('/trip/booking%3Aabc')).toBe(
      `/login?next=${encodeURIComponent('/trip/booking%3Aabc')}`
    );
  });
});
