import { isSupportApiEnabled } from '@/config/environment';
import { SUPPORT_PAGE_SIZE } from '@/constants/support';
import { travelRequest, asString, asNumber } from '@/services/travelHttp';
import type {
  FaqItem,
  SupportContactInfo,
  SupportCreateInput,
  SupportCreateResult,
  SupportMessage,
  SupportTicketDetail,
  SupportTicketPage,
  SupportTicketSummary,
} from '@/types/support';

/**
 * Phase 12 — Help & Support adapters.
 *
 * Verified contract (backend-test):
 *   GET  /api/faqs                     → public active FAQ list
 *   GET  /api/support/contact          → verified public contact config
 *   GET  /api/traveller/support        → session-owned tickets, paginated
 *   GET  /api/traveller/support/[id]   → owner-only detail + thread
 *   POST /api/traveller/support        → create ticket (validated upstream)
 *   POST /api/traveller/support/[id]   → traveller reply
 *
 * Feedback reuses the support-ticket pipeline with category 'feedback' —
 * there is no separate feedback backend, and we never fake one.
 *
 * Activation: EXPO_PUBLIC_SUPPORT_DATA_SOURCE=api + approved origin.
 * Disabled → TravelApiError; screens show an honest unavailable state.
 */

const SUPPORT_ENABLED = isSupportApiEnabled();

function enabled(): boolean {
  return SUPPORT_ENABLED;
}

function asArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
}

function normalizeTicket(row: Record<string, unknown>): SupportTicketSummary | null {
  const id = asString(row._id);
  const ticketNumber = asString(row.ticketNumber);
  if (!id || !ticketNumber) return null;
  const related = row.relatedRecord as Record<string, unknown> | null | undefined;
  return {
    id,
    ticketNumber,
    subject: asString(row.subject),
    category: asString(row.category) || 'general',
    status: asString(row.status) || 'unknown',
    bookingReference: asString(row.bookingReference) || null,
    relatedRecord:
      related && typeof related === 'object'
        ? {
            kind: asString(related.kind) || 'unknown',
            id: asString(related.id),
            reference: asString(related.reference),
          }
        : null,
    lastMessage: asString(row.lastMessage) || null,
    messageCount: asNumber(row.messageCount) ?? 0,
    createdAt: asString(row.createdAt) || null,
    updatedAt: asString(row.updatedAt) || null,
  };
}

function normalizeMessage(row: Record<string, unknown>): SupportMessage {
  return {
    sender: asString(row.sender) || 'support',
    message: asString(row.message),
    createdAt: asString(row.createdAt) || null,
  };
}

export async function fetchFaqs(signal?: AbortSignal): Promise<FaqItem[]> {
  const data = await travelRequest<unknown>(enabled(), 'GET', '/api/faqs', undefined, undefined, signal);
  return asArray(data)
    .map((row): FaqItem | null => {
      const question = asString(row.question);
      const answer = asString(row.answer);
      if (!question || !answer) return null;
      return {
        id: asString(row._id) || `${asString(row.order)}-${question.slice(0, 24)}`,
        question,
        answer,
        category: asString(row.category) || 'General',
        order: asNumber(row.order) ?? 0,
      };
    })
    .filter((f): f is FaqItem => f !== null)
    .sort((a, b) => a.order - b.order);
}

export async function fetchSupportContact(signal?: AbortSignal): Promise<SupportContactInfo> {
  const data = await travelRequest<Record<string, unknown>>(
    enabled(),
    'GET',
    '/api/support/contact',
    undefined,
    undefined,
    signal
  );
  const c = (data.contact ?? {}) as Record<string, unknown>;
  return {
    email: asString(c.email) || null,
    phoneDisplay: asString(c.phoneDisplay) || null,
    phoneHref: asString(c.phoneHref) || null,
    whatsappDisplay: asString(c.whatsappDisplay) || null,
    whatsappHref: asString(c.whatsappHref) || null,
    businessHours: asString(c.businessHours) || null,
    note: asString(c.note) || null,
  };
}

export async function fetchSupportTickets(
  opts: { page?: number; status?: string; search?: string; pageSize?: number } = {},
  signal?: AbortSignal
): Promise<SupportTicketPage> {
  const params = new URLSearchParams();
  params.set('page', String(opts.page ?? 1));
  params.set('pageSize', String(opts.pageSize ?? SUPPORT_PAGE_SIZE));
  if (opts.status) params.set('status', opts.status);
  if (opts.search) params.set('search', opts.search);
  const data = await travelRequest<Record<string, unknown>>(
    enabled(),
    'GET',
    `/api/traveller/support?${params.toString()}`,
    undefined,
    undefined,
    signal
  );
  const tickets = asArray(data.tickets)
    .map(normalizeTicket)
    .filter((t): t is SupportTicketSummary => t !== null);
  const p = (data.pagination ?? {}) as Record<string, unknown>;
  const total = asNumber(p.total) ?? null;
  const page = asNumber(p.page) ?? opts.page ?? 1;
  const pageSize = asNumber(p.pageSize) ?? opts.pageSize ?? SUPPORT_PAGE_SIZE;
  const totalPages = asNumber(p.totalPages) ?? null;
  return {
    tickets,
    page,
    pageSize,
    total,
    totalPages,
    hasMore: total !== null ? page * pageSize < total : tickets.length === pageSize,
  };
}

export async function fetchSupportTicket(id: string, signal?: AbortSignal): Promise<SupportTicketDetail> {
  const data = await travelRequest<Record<string, unknown>>(
    enabled(),
    'GET',
    `/api/traveller/support/${encodeURIComponent(id)}`,
    undefined,
    undefined,
    signal
  );
  const row = (data.ticket ?? {}) as Record<string, unknown>;
  const base = normalizeTicket(row);
  if (!base) throw new Error('Invalid ticket response');
  return {
    ...base,
    messages: asArray(row.messages).map(normalizeMessage),
  };
}

export async function createSupportTicket(input: SupportCreateInput, signal?: AbortSignal): Promise<SupportCreateResult> {
  const data = await travelRequest<Record<string, unknown>>(
    enabled(),
    'POST',
    '/api/traveller/support',
    {
      subject: input.subject,
      category: input.category,
      message: input.message,
      ...(input.bookingReference ? { bookingReference: input.bookingReference } : {}),
      clientRequestId: input.clientRequestId,
    },
    undefined,
    signal
  );
  const t = (data.ticket ?? {}) as Record<string, unknown>;
  return {
    ticketId: asString(t._id),
    ticketNumber: asString(t.ticketNumber),
    status: asString(t.status) || 'open',
    deduplicated: data.deduplicated === true,
  };
}

export async function replyToSupportTicket(
  id: string,
  message: string,
  clientRequestId?: string,
  signal?: AbortSignal
): Promise<void> {
  await travelRequest<Record<string, unknown>>(
    enabled(),
    'POST',
    `/api/traveller/support/${encodeURIComponent(id)}`,
    { message, ...(clientRequestId ? { clientRequestId } : {}) },
    undefined,
    signal
  );
}

export const SUPPORT_API_ENABLED = SUPPORT_ENABLED;
