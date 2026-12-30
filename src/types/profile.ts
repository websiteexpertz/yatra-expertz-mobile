/**
 * Phase 13 — Profile & account management contracts.
 * Shapes mirror the verified isolated-backend responses; nothing here is
 * fabricated — fields the backend does not provide stay undefined.
 */

export type NotificationPreferences = {
  bookingUpdates: boolean;
  paymentNotifications: boolean;
  /** Phase 15 — check-in/stay/checkout reminders (push + email). */
  tripReminders: boolean;
  promotionalEmails: boolean;
};

/** GET /api/user/profile → { user, profile } merged view. */
export type TravellerProfile = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  /** Server-reported flags — only shown when genuinely true. */
  emailVerified: boolean;
  mobileVerified: boolean;
  createdAt?: string;
  profileImage?: string;
  // Extended profile fields supported by PUT /api/user/profile.
  gender?: string;
  dateOfBirth?: string;
  nationality?: string;
  maritalStatus?: string;
  anniversaryDate?: string;
  alternateContact?: string;
  city?: string;
  state?: string;
  address?: string;
  pinCode?: string;
  notificationPreferences?: NotificationPreferences | null;
};

/** Editable subset enforced by the backend field allowlist. */
export type ProfileUpdateInput = {
  name?: string;
  gender?: string;
  dateOfBirth?: string;
  nationality?: string;
  maritalStatus?: string;
  anniversaryDate?: string;
  alternateContact?: string;
  city?: string;
  state?: string;
  address?: string;
  pinCode?: string;
  notificationPreferences?: NotificationPreferences;
};

/** GET /api/user/sessions row (sanitized — no token material). */
export type AccountSession = {
  id: string;
  familyId: string;
  devicePlatform: string;
  deviceName: string;
  device: string;
  browser: string;
  ipAddress: string;
  location: string;
  createdAt?: string;
  lastUsedAt?: string;
  isCurrent: boolean;
};

export type EmailChangeRequestResult = { expiresIn?: number };
export type EmailChangeConfirmResult = { email: string };

export type DeleteAccountResult = {
  status: 'completed' | 'processing' | 'failed';
  requestedAt?: string;
  completedAt?: string | null;
};

/** Fields the edit form may submit — everything else is server-owned. */
export const PROFILE_EDITABLE_FIELDS = [
  'name',
  'gender',
  'dateOfBirth',
  'nationality',
  'maritalStatus',
  'anniversaryDate',
  'alternateContact',
  'city',
  'state',
  'address',
  'pinCode',
] as const;
