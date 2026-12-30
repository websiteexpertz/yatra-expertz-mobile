/**
 * Phase 13 — Profile/account constants.
 * Official links and verified support details only — no invented content.
 */
import Constants from 'expo-constants';

export const OFFICIAL_WEBSITE_URL = 'https://www.yatraexpertz.com/';
export const PRIVACY_POLICY_URL = `${OFFICIAL_WEBSITE_URL}privacy-policy`;
export const TERMS_URL = `${OFFICIAL_WEBSITE_URL}terms-and-conditions`;
export const ABOUT_URL = `${OFFICIAL_WEBSITE_URL}about-us`;

/** Real application version from project metadata — never hardcoded. */
export const APP_VERSION = Constants.expoConfig?.version ?? 'unknown';
export const APP_BUILD = Constants.expoConfig?.ios?.buildNumber
  ?? Constants.expoConfig?.android?.versionCode?.toString()
  ?? '';

export function appVersionLabel(): string {
  return APP_BUILD ? `Version ${APP_VERSION} (${APP_BUILD})` : `Version ${APP_VERSION}`;
}

/** Verified support channels (mirrors /api/support/contact contract). */
export const SUPPORT_CONTACT = {
  email: 'support@yatraexpertz.com',
  hours: 'Monday–Saturday, 10:00 AM – 7:00 PM IST',
} as const;
