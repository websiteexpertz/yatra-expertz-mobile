/**
 * Post-auth redirect validation — only known internal routes.
 * A leading slash alone is NOT sufficient (blocks loops and unexpected
 * internal routes); external URLs, protocol-relative URLs, malformed
 * paths and navigation-injection attempts all resolve to '/'.
 */
const ALLOWED_NEXT = new Set([
  '/',
  '/profile',
  '/trips',
  '/explore',
  '/support',
  '/hotels',
  '/homestays',
  '/luxury',
  '/flights',
  '/buses',
  '/cabs',
  '/trains',
]);
const ALLOWED_NEXT_PREFIXES = [
  '/account/',
  '/support/',
  '/destination/',
  '/state/',
  '/city/',
  '/service/',
  '/hotels/',
  '/homestays/',
  '/luxury/',
  '/booking/',
  '/trip/',
  '/flights/',
  '/buses/',
  '/cabs/',
  '/trains/',
];

export function safeRedirectPath(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') return '/';
  const value = raw.trim();
  if (!value.startsWith('/') || value.startsWith('//')) return '/';
  if (/[\r\n\0]/.test(value) || value.includes('://') || value.includes('\\')) return '/';
  if (!value.startsWith('/')) return '/';
  // Strip any query/fragment — routes are path-only.
  const path = value.split(/[?#]/)[0];
  if (ALLOWED_NEXT.has(path)) return path;
  if (ALLOWED_NEXT_PREFIXES.some((p) => path.startsWith(p))) return path;
  return '/';
}

/**
 * Notification deep-link validation. Same allowlist as safeRedirectPath but
 * preserves a strictly-validated query string (e.g. `?section=payments`) so
 * notification taps can land on filtered views. Anything unexpected resolves
 * to '/'.
 */
export function safeNotificationPath(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') return '/';
  const value = raw.trim();
  if (!value.startsWith('/') || value.startsWith('//')) return '/';
  if (/[\r\n\0]/.test(value) || value.includes('://') || value.includes('\\')) return '/';
  const [pathPart, ...rest] = value.split('?');
  const query = rest.join('?');
  const base = safeRedirectPath(pathPart);
  if (base !== pathPart) return base === '/' && pathPart !== '/' ? '/' : base;
  if (!query) return base;
  // Query values are restricted to a conservative charset — no spaces,
  // quotes, angle brackets or control characters.
  if (!/^[A-Za-z0-9_=&%.\-]*$/.test(query) || query.length > 200) return base;
  return `${base}?${query}`;
}
