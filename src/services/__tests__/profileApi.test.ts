/* eslint-disable import/first -- jest.mock factories must precede imports */

jest.mock('@/services/apiClient', () => {
  const actual = jest.requireActual<typeof import('@/services/apiClient')>('@/services/apiClient');
  return { ...actual, apiRequest: jest.fn() };
});
jest.mock('@/services/sessionManager', () => ({
  getAccessToken: jest.fn(() => 'test-token'),
}));
jest.mock('@/config/environment', () => ({
  isProfileApiEnabled: jest.fn(() => true),
  isAuthApiEnabled: jest.fn(() => true),
  getApiBaseUrl: jest.fn(() => 'https://gw.test'),
}));

import { apiRequest, ApiRequestError } from '@/services/apiClient';
import { getAccessToken } from '@/services/sessionManager';
import { isProfileApiEnabled, isAuthApiEnabled } from '@/config/environment';
import {
  changePassword,
  confirmEmailChange,
  fetchAboutContent,
  fetchAccountSessions,
  fetchTravellerProfile,
  removeProfileImage,
  requestAccountDeletion,
  requestEmailChange,
  revokeAccountSession,
  revokeAllAccountSessions,
  updateTravellerProfile,
} from '@/services/profileApi';

const mockRequest = apiRequest as jest.Mock;
const mockToken = getAccessToken as jest.Mock;
const mockProfileEnabled = isProfileApiEnabled as jest.Mock;
const mockAuthEnabled = isAuthApiEnabled as jest.Mock;

const PROFILE_PAYLOAD = {
  user: {
    id: 'u1',
    email: 'priya@example.com',
    mobile: '9876500001',
    emailVerified: true,
    mobileVerified: true,
    createdAt: '2025-01-01T00:00:00Z',
    image: '',
  },
  profile: {
    name: 'Priya Sharma',
    email: 'priya@example.com',
    city: 'New Delhi',
    state: 'Delhi',
    gender: 'female',
    notificationPreferences: {
      bookingUpdates: true,
      paymentNotifications: false,
      promotionalEmails: true,
    },
    profileImage: '/api/files/abc123',
  },
};

beforeEach(() => {
  jest.clearAllMocks();
  mockProfileEnabled.mockReturnValue(true);
  mockAuthEnabled.mockReturnValue(true);
  mockToken.mockReturnValue('test-token');
});

describe('fetchTravellerProfile', () => {
  it('normalizes the merged user+profile payload', async () => {
    mockRequest.mockResolvedValue({ data: PROFILE_PAYLOAD });
    const p = await fetchTravellerProfile();
    expect(p.id).toBe('u1');
    expect(p.name).toBe('Priya Sharma');
    expect(p.email).toBe('priya@example.com');
    expect(p.mobile).toBe('9876500001');
    expect(p.emailVerified).toBe(true);
    expect(p.mobileVerified).toBe(true);
    expect(p.city).toBe('New Delhi');
    expect(p.profileImage).toBe('/api/files/abc123');
    expect(p.notificationPreferences).toEqual({
      bookingUpdates: true,
      paymentNotifications: false,
      tripReminders: true,
      promotionalEmails: true,
    });
    expect(mockRequest).toHaveBeenCalledWith('/api/user/profile', expect.objectContaining({ token: 'test-token' }));
  });

  it('defaults promotionalEmails to false when prefs are partial', async () => {
    mockRequest.mockResolvedValue({
      data: {
        user: { id: 'u2', email: 'a@b.com' },
        profile: { name: 'A', notificationPreferences: { bookingUpdates: true } },
      },
    });
    const p = await fetchTravellerProfile();
    expect(p.notificationPreferences?.promotionalEmails).toBe(false);
    expect(p.notificationPreferences?.paymentNotifications).toBe(true);
  });

  it('throws ProfileApiError(0) when the gate is disabled', async () => {
    mockProfileEnabled.mockReturnValue(false);
    await expect(fetchTravellerProfile()).rejects.toMatchObject({ name: 'ProfileApiError', status: 0 });
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('throws 401 when no access token exists', async () => {
    mockToken.mockReturnValue(null);
    await expect(fetchTravellerProfile()).rejects.toMatchObject({ status: 401 });
  });

  it('maps ApiRequestError status through', async () => {
    mockRequest.mockRejectedValue(new ApiRequestError(403, 'Forbidden'));
    await expect(fetchTravellerProfile()).rejects.toMatchObject({ status: 403 });
  });
});

describe('updateTravellerProfile', () => {
  it('PUTs the allowlisted input then refetches the merged profile', async () => {
    mockRequest
      .mockResolvedValueOnce({ data: { success: true } }) // PUT
      .mockResolvedValueOnce({ data: PROFILE_PAYLOAD }); // GET refetch
    const p = await updateTravellerProfile({ name: 'Priya R. Sharma', city: 'Jaipur' });
    expect(mockRequest).toHaveBeenNthCalledWith(
      1,
      '/api/user/profile',
      expect.objectContaining({ method: 'PUT', body: { name: 'Priya R. Sharma', city: 'Jaipur' } }),
    );
    // apiRequest defaults method to GET — the refetch omits the option.
    expect(mockRequest.mock.calls[1][1].method ?? 'GET').toBe('GET');
    expect(p.name).toBe('Priya Sharma');
  });
});

describe('changePassword', () => {
  it('PATCHes current+new password', async () => {
    mockRequest.mockResolvedValue({ data: { success: true } });
    await changePassword('Old1Pass', 'New1Pass');
    expect(mockRequest).toHaveBeenCalledWith(
      '/api/user/profile',
      expect.objectContaining({
        method: 'PATCH',
        body: { currentPassword: 'Old1Pass', newPassword: 'New1Pass' },
      }),
    );
  });
});

describe('profile image', () => {
  it('removeProfileImage issues DELETE', async () => {
    mockRequest.mockResolvedValue({ data: { success: true } });
    await removeProfileImage();
    expect(mockRequest).toHaveBeenCalledWith(
      '/api/user/profile/image',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });
});

describe('sessions', () => {
  it('maps session rows and preserves isCurrent', async () => {
    mockRequest.mockResolvedValue({
      data: {
        sessions: [
          { id: 's1', familyId: 'f1', devicePlatform: 'IOS', deviceName: 'iPhone', isCurrent: true },
          { id: 's2', familyId: 'f2', devicePlatform: 'ANDROID', device: 'Pixel', isCurrent: false },
        ],
      },
    });
    const ss = await fetchAccountSessions();
    expect(ss).toHaveLength(2);
    expect(ss[0].isCurrent).toBe(true);
    expect(ss[1].device).toBe('Pixel');
    expect(ss[0]).not.toHaveProperty('accessToken');
  });

  it('revokes a single session by id and all sessions via {all:true}', async () => {
    mockRequest.mockResolvedValue({ data: { success: true } });
    await revokeAccountSession('s2');
    expect(mockRequest).toHaveBeenCalledWith(
      '/api/user/sessions',
      expect.objectContaining({ method: 'DELETE', body: { id: 's2' } }),
    );
    await revokeAllAccountSessions();
    expect(mockRequest).toHaveBeenLastCalledWith(
      '/api/user/sessions',
      expect.objectContaining({ method: 'DELETE', body: { all: true } }),
    );
  });
});

describe('email change', () => {
  it('request sends trimmed email + password', async () => {
    mockRequest.mockResolvedValue({ data: { success: true, expiresIn: 600 } });
    const res = await requestEmailChange('  new@example.com ', 'pw');
    expect(res.expiresIn).toBe(600);
    expect(mockRequest).toHaveBeenCalledWith(
      '/api/user/email-change/request',
      expect.objectContaining({ method: 'POST', body: { newEmail: 'new@example.com', currentPassword: 'pw' } }),
    );
  });

  it('confirm returns the committed email', async () => {
    mockRequest.mockResolvedValue({ data: { success: true, email: 'new@example.com' } });
    const email = await confirmEmailChange('new@example.com', 'grant-1', 'pw');
    expect(email).toBe('new@example.com');
    expect(mockRequest).toHaveBeenCalledWith(
      '/api/user/email-change/confirm',
      expect.objectContaining({
        method: 'POST',
        body: { newEmail: 'new@example.com', verificationGrant: 'grant-1', currentPassword: 'pw' },
      }),
    );
  });
});

describe('account deletion', () => {
  it('always sends confirmation=DELETE with a stable clientRequestId', async () => {
    mockRequest.mockResolvedValue({
      data: { success: true, deletion: { status: 'completed', requestedAt: 't', completedAt: 't2' } },
    });
    const res = await requestAccountDeletion('pw', 'req-12345678');
    expect(res.status).toBe('completed');
    expect(mockRequest).toHaveBeenCalledWith(
      '/api/user/account/delete',
      expect.objectContaining({
        method: 'POST',
        body: { password: 'pw', confirmation: 'DELETE', clientRequestId: 'req-12345678' },
      }),
    );
  });

  it('reports processing status honestly (never upgrades it)', async () => {
    mockRequest.mockResolvedValue({
      data: { success: false, deletion: { status: 'processing', requestedAt: 't', completedAt: null } },
    });
    const res = await requestAccountDeletion('pw', 'req-12345678');
    expect(res.status).toBe('processing');
    expect(res.completedAt).toBeNull();
  });
});

describe('fetchAboutContent', () => {
  it('returns [] when the profile gate is disabled', async () => {
    mockProfileEnabled.mockReturnValue(false);
    await expect(fetchAboutContent()).resolves.toEqual([]);
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('maps about items preserving server order', async () => {
    mockRequest.mockResolvedValue({
      data: [
        { _id: 'a1', section: 'story', title: 'Our Story', content: 'Text', order: 1 },
        { section: 'mission', heading: 'Mission', description: 'Desc', order: 2 },
      ],
    });
    const items = await fetchAboutContent();
    expect(items).toHaveLength(2);
    expect(items[0].title).toBe('Our Story');
    expect(items[1].title).toBe('Mission');
    expect(items[1].id).toBe('about-1');
  });
});
