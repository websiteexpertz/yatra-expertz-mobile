import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { getApiBaseUrl, isTripsApiEnabled } from '@/config/environment';
import { getAccessToken } from '@/services/sessionManager';
import { fetchBookingDocuments, TRIPS_API_ENABLED } from '@/services/tripsApi';
import type { BookingDocumentMeta } from '@/types/trips';
import { fetchWithTimeout } from '@/services/fetchWithTimeout';

/**
 * Phase 11 — traveller documents (vouchers / invoices / booking documents).
 *
 * Metadata: GET /api/bookings/[id]/documents (owner-checked upstream).
 * Binary:   GET /api/bookings/[id]/documents/[documentId]
 *           GET /api/user/cab-bookings/[id]/voucher
 *           GET /api/user/cab-bookings/[id]/invoice (paid bookings only)
 *
 * PDFs are fetched with the traveller Bearer token, validated
 * (content-type + size cap), written to the private app cache under
 * PII-free filenames, then handed to the OS share sheet and deleted.
 * Auth headers are only ever sent to the configured API origin — the URL
 * is built from getApiBaseUrl() and a strictly relative path, so they can
 * never leak to an untrusted host. Nothing is stored long-term.
 */

export class DocumentApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'DocumentApiError';
    this.status = status;
  }
}

const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB sanity cap
const TRIP_DOC_PREFIX = 'tripdoc-';

function authHeaders(): Record<string, string> {
  const token = getAccessToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    'X-Client-Platform': Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
  };
}

export async function listBookingDocuments(
  bookingId: string,
  signal?: AbortSignal
): Promise<BookingDocumentMeta[]> {
  return fetchBookingDocuments(bookingId, signal);
}

/** Filename-safe id fragment — uses record ids only, never personal data. */
function safeIdFragment(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48) || 'x';
}

function tripDocFilename(kind: string, idFragment: string): string {
  return `${TRIP_DOC_PREFIX}${kind}-${safeIdFragment(idFragment)}.pdf`;
}

async function downloadValidatedPdf(
  path: string,
  filename: string,
  signal?: AbortSignal
): Promise<{ file: File; token: string | null }> {
  if (!isTripsApiEnabled()) {
    throw new DocumentApiError(0, 'Trip documents are not configured for this build.');
  }
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new DocumentApiError(0, 'Invalid document path');
  }
  // Capture the session token up front: if the account changes mid-download
  // (logout / sign-in as someone else), the completed file must be discarded
  // rather than shared under the wrong identity.
  const token = getAccessToken();
  // URL is always `${configuredApiOrigin}${relativePath}` — auth headers can
  // only reach our own gateway/backend, never a third-party host.
  const url = `${getApiBaseUrl()}${path}`;
  const res = await fetchWithTimeout(url, {
    headers: authHeaders(),
    signal,
    // Reject redirects outright — a redirect could forward the Bearer token
    // to an untrusted origin or silently serve different content.
    redirect: 'error',
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new DocumentApiError(
      res.status,
      res.status === 409
        ? 'This document is not available yet.'
        : detail || `Download failed (${res.status})`
    );
  }
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/pdf')) {
    throw new DocumentApiError(0, 'The server did not return a PDF document.');
  }
  const declared = Number(res.headers.get('content-length') ?? 0);
  if (declared > MAX_DOCUMENT_BYTES) {
    throw new DocumentApiError(0, 'Document is too large to open.');
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_DOCUMENT_BYTES) {
    throw new DocumentApiError(0, 'Document download was empty or too large.');
  }
  if (bytes.byteLength > 4 && !(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) {
    // "%PDF" magic — reject non-PDF payloads even if mislabeled.
    throw new DocumentApiError(0, 'Downloaded file is not a valid PDF.');
  }
  // Session changed while bytes were in flight — discard, never share.
  if (getAccessToken() !== token) {
    throw new DocumentApiError(0, 'Your session changed during the download. Please try again.');
  }

  const target = new File(Paths.cache, filename);
  target.create({ intermediates: true, overwrite: true });
  await target.write(bytes);
  return { file: target, token };
}

async function shareAndCleanup(file: File, dialogTitle: string, token: string | null): Promise<void> {
  try {
    // Final guard: never present a document downloaded under a previous
    // account to the current session.
    if (getAccessToken() !== token) {
      throw new DocumentApiError(0, 'Your session changed. Please sign in again to view documents.');
    }
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle });
    }
  } finally {
    // Temporary document — remove as soon as the share sheet closes.
    try {
      if (file.exists) file.delete();
    } catch {
      // best-effort cleanup; orphan sweep handles leftovers
    }
  }
}

/** Download a booking document PDF and open the OS share sheet. */
export async function openBookingDocument(
  bookingId: string,
  document: BookingDocumentMeta
): Promise<void> {
  const { file, token } = await downloadValidatedPdf(
    `/api/bookings/${encodeURIComponent(bookingId)}/documents/${encodeURIComponent(document.documentId)}`,
    tripDocFilename('doc', document.documentId)
  );
  await shareAndCleanup(file, 'Trip document', token);
}

/** Download a cab booking voucher PDF (authenticated ownership required). */
export async function openCabVoucher(cabBookingId: string): Promise<void> {
  const { file, token } = await downloadValidatedPdf(
    `/api/user/cab-bookings/${encodeURIComponent(cabBookingId)}/voucher`,
    tripDocFilename('cabvoucher', cabBookingId)
  );
  await shareAndCleanup(file, 'Cab voucher', token);
}

/**
 * Download a cab booking invoice PDF. Upstream returns 409 unless the
 * booking paymentStatus is 'paid' — callers should gate on that first.
 */
export async function openCabInvoice(cabBookingId: string): Promise<void> {
  const { file, token } = await downloadValidatedPdf(
    `/api/user/cab-bookings/${encodeURIComponent(cabBookingId)}/invoice`,
    tripDocFilename('cabinvoice', cabBookingId)
  );
  await shareAndCleanup(file, 'Cab invoice', token);
}

/**
 * Delete any leftover trip-document PDFs in the cache directory — called on
 * logout and on Trips screen mount so documents from a previous session are
 * never retained or displayed.
 */
export async function cleanupTripDocumentCache(): Promise<void> {
  try {
    const cache = new Directory(Paths.cache);
    if (!cache.exists) return;
    for (const entry of cache.list()) {
      if (entry instanceof File && entry.name.startsWith(TRIP_DOC_PREFIX)) {
        try {
          entry.delete();
        } catch {
          // ignore individual failures
        }
      }
    }
  } catch {
    // best-effort
  }
}

export { TRIPS_API_ENABLED };
