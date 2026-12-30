import { safeNotificationPath, safeRedirectPath } from '@/utils/safeRedirect';

describe('safeRedirectPath', () => {
  it('allows known internal routes', () => {
    expect(safeRedirectPath('/')).toBe('/');
    expect(safeRedirectPath('/profile')).toBe('/profile');
    expect(safeRedirectPath('/trips')).toBe('/trips');
    expect(safeRedirectPath('/explore')).toBe('/explore');
    expect(safeRedirectPath('/support')).toBe('/support');
  });

  it('allows approved detail prefixes', () => {
    expect(safeRedirectPath('/destination/goa')).toBe('/destination/goa');
    expect(safeRedirectPath('/state/maharashtra')).toBe('/state/maharashtra');
    expect(safeRedirectPath('/city/mumbai')).toBe('/city/mumbai');
    expect(safeRedirectPath('/service/cab')).toBe('/service/cab');
  });

  it('allows accommodation and booking routes', () => {
    expect(safeRedirectPath('/hotels')).toBe('/hotels');
    expect(safeRedirectPath('/hotels/results?city=Goa')).toBe('/hotels/results');
    expect(safeRedirectPath('/homestays/abc123')).toBe('/homestays/abc123');
    expect(safeRedirectPath('/luxury')).toBe('/luxury');
    expect(safeRedirectPath('/booking/review')).toBe('/booking/review');
    expect(safeRedirectPath('/booking/rooms')).toBe('/booking/rooms');
  });

  it('rejects lookalike accommodation prefixes', () => {
    expect(safeRedirectPath('/hotelspam')).toBe('/');
    expect(safeRedirectPath('/bookingx/review')).toBe('/');
    expect(safeRedirectPath('/luxuryy')).toBe('/');
  });

  it('rejects external and protocol-relative URLs', () => {
    expect(safeRedirectPath('https://evil.com')).toBe('/');
    expect(safeRedirectPath('//evil.com')).toBe('/');
    expect(safeRedirectPath('javascript:alert(1)')).toBe('/');
    expect(safeRedirectPath('evil.com/path')).toBe('/');
  });

  it('rejects unknown internal routes and injection attempts', () => {
    expect(safeRedirectPath('/admin')).toBe('/');
    expect(safeRedirectPath('/onboarding')).toBe('/');
    expect(safeRedirectPath('/login')).toBe('/');
    expect(safeRedirectPath('/profile\n/admin')).toBe('/');
    expect(safeRedirectPath('/profile%0a/admin')).toBe('/');
  });

  it('allows trip detail routes used by notification deep links', () => {
    expect(safeRedirectPath('/trip/booking%3Aabc123')).toBe('/trip/booking%3Aabc123');
    expect(safeRedirectPath('/trip/enquiry%3Aproperty%3Aabc123')).toBe('/trip/enquiry%3Aproperty%3Aabc123');
  });

  it('handles empty and missing values', () => {
    expect(safeRedirectPath(undefined)).toBe('/');
    expect(safeRedirectPath(null)).toBe('/');
    expect(safeRedirectPath('')).toBe('/');
    expect(safeRedirectPath('   ')).toBe('/');
  });
});

describe('safeNotificationPath', () => {
  it('allows deep links with a conservative query string', () => {
    expect(safeNotificationPath('/trips?section=payments')).toBe('/trips?section=payments');
    expect(safeNotificationPath('/trip/booking%3Aabc123')).toBe('/trip/booking%3Aabc123');
    expect(safeNotificationPath('/support/requests')).toBe('/support/requests');
  });

  it('rejects unsafe queries and falls back to the bare path', () => {
    expect(safeNotificationPath('/trips?x=<script>')).toBe('/trips');
    expect(safeNotificationPath('/trips?x=a b')).toBe('/trips');
    expect(safeNotificationPath('/trips?x=' + 'a'.repeat(300))).toBe('/trips');
  });

  it('rejects external URLs and unknown routes', () => {
    expect(safeNotificationPath('https://evil.com/trips')).toBe('/');
    expect(safeNotificationPath('//evil.com')).toBe('/');
    expect(safeNotificationPath('/admin')).toBe('/');
    expect(safeNotificationPath(undefined)).toBe('/');
    expect(safeNotificationPath(null)).toBe('/');
  });
});
