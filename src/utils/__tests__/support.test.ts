/* eslint-disable import/first -- jest.mock factories must precede imports */

jest.mock('@/services/sessionManager', () => ({
  getAccessToken: jest.fn(() => 'test-token'),
}));

const mockTravelRequest = jest.fn();
jest.mock('@/services/travelHttp', () => ({
  travelRequest: (...args: unknown[]) => mockTravelRequest(...args),
  asString: (v: unknown) => (typeof v === 'string' ? v.trim() : ''),
  asNumber: (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  },
}));

jest.mock('@/config/environment', () => ({
  isSupportApiEnabled: jest.fn(() => true),
}));

import {
  fetchFaqs,
  fetchSupportContact,
  fetchSupportTicket,
  fetchSupportTickets,
  createSupportTicket,
  replyToSupportTicket,
  SUPPORT_API_ENABLED,
} from '@/services/supportApi';
import {
  SUPPORT_CATEGORIES,
  SUPPORT_ISSUE_TYPES,
  SUPPORT_TOPICS,
} from '@/constants/support';
import {
  supportCategoryLabel,
  supportFormatDate,
  supportStatusColor,
  supportStatusLabel,
} from '@/utils/supportDisplay';
import {
  validateEmail,
  validateMessage,
  validateName,
  validatePhone,
  validateRating,
  validateReply,
  validateSubject,
} from '@/utils/supportValidation';

describe('supportValidation', () => {
  it('validates subject length', () => {
    expect(validateSubject('')).toMatch(/at least 4/);
    expect(validateSubject('abc')).toMatch(/at least 4/);
    expect(validateSubject('abcd')).toBeNull();
    expect(validateSubject('x'.repeat(161))).toMatch(/too long/);
  });

  it('validates message length', () => {
    expect(validateMessage('short')).toMatch(/at least 10/);
    expect(validateMessage('a'.repeat(10))).toBeNull();
    expect(validateMessage('x'.repeat(5001))).toMatch(/too long/);
  });

  it('validates email strictly', () => {
    expect(validateEmail('')).toMatch(/required/);
    expect(validateEmail('not-an-email')).toMatch(/valid email/);
    expect(validateEmail('a@b.co')).toBeNull();
  });

  it('phone is optional but format-checked', () => {
    expect(validatePhone('')).toBeNull();
    expect(validatePhone('+91 98765 43210')).toBeNull();
    expect(validatePhone('abc!')).toMatch(/valid mobile/);
    expect(validatePhone('123')).toMatch(/valid mobile/);
  });

  it('validates rating and reply', () => {
    expect(validateRating(null)).toMatch(/rating/);
    expect(validateRating(0)).toMatch(/rating/);
    expect(validateRating(6)).toMatch(/rating/);
    expect(validateRating(4)).toBeNull();
    expect(validateReply('')).toMatch(/empty/);
    expect(validateReply('ok')).toBeNull();
    expect(validateName('')).toMatch(/required/);
  });
});

describe('supportDisplay', () => {
  it('maps known statuses and preserves unknown honestly', () => {
    expect(supportStatusLabel('open')).toBe('Open');
    expect(supportStatusLabel('in_progress')).toBe('In Progress');
    expect(supportStatusLabel('resolved')).toBe('Resolved');
    expect(supportStatusLabel('closed')).toBe('Closed');
    expect(supportStatusLabel('awaiting_response')).toBe('Status unavailable');
    expect(supportStatusLabel('weird')).toBe('Status unavailable');
    expect(supportStatusLabel(null)).toBe('Status unavailable');
    expect(supportStatusLabel('')).toBe('Status unavailable');
  });

  it('colors unknown statuses neutrally', () => {
    expect(typeof supportStatusColor('open')).toBe('string');
    expect(typeof supportStatusColor('bogus')).toBe('string');
  });

  it('labels categories and formats dates safely', () => {
    expect(supportCategoryLabel('payment')).toBe('Payment');
    expect(supportCategoryLabel('mystery')).toBe('mystery');
    expect(supportFormatDate('not-a-date')).toBe('');
    expect(supportFormatDate(null)).toBe('');
    expect(supportFormatDate('2026-01-15T10:00:00Z')).not.toBe('');
  });
});

describe('support constants', () => {
  it('categories match the backend allowlist', () => {
    const values = SUPPORT_CATEGORIES.map((c) => c.value);
    for (const v of ['booking', 'payment', 'refund', 'documents', 'modification', 'cancellation', 'account', 'feedback', 'general', 'property']) {
      expect(values).toContain(v);
    }
  });

  it('issue types map to valid categories', () => {
    const cats = new Set(SUPPORT_CATEGORIES.map((c) => c.value));
    for (const i of SUPPORT_ISSUE_TYPES) {
      expect(cats.has(i.category)).toBe(true);
    }
  });

  it('topics only reference supported services', () => {
    // No topic may promise ticketing for flights/buses/trains.
    for (const t of SUPPORT_TOPICS) {
      expect(t.label).not.toMatch(/book flight|book bus|book train|ticket/i);
    }
    expect(SUPPORT_TOPICS.length).toBeGreaterThanOrEqual(10);
  });
});

describe('supportApi', () => {
  beforeEach(() => mockTravelRequest.mockReset());

  it('is enabled when the gate resolves', () => {
    expect(SUPPORT_API_ENABLED).toBe(true);
  });

  it('fetchFaqs normalizes and sorts by order', async () => {
    mockTravelRequest.mockResolvedValue([
      { _id: 'b', question: 'Q2', answer: 'A2', category: 'Payments', order: 2, active: true },
      { _id: 'a', question: 'Q1', answer: 'A1', category: 'Bookings', order: 1, active: true },
      { question: '', answer: 'skip' },
    ]);
    const faqs = await fetchFaqs();
    expect(faqs).toHaveLength(2);
    expect(faqs[0].question).toBe('Q1');
    expect(faqs[1].category).toBe('Payments');
    expect(mockTravelRequest).toHaveBeenCalledWith(true, 'GET', '/api/faqs', undefined, undefined, undefined);
  });

  it('fetchSupportContact maps verified fields', async () => {
    mockTravelRequest.mockResolvedValue({
      contact: {
        email: 'support@yatraexpertz.com',
        phoneHref: 'tel:+918923992522',
        whatsappHref: 'https://wa.me/918923992522',
        businessHours: 'Monday–Saturday',
      },
    });
    const c = await fetchSupportContact();
    expect(c.email).toBe('support@yatraexpertz.com');
    expect(c.phoneHref).toBe('tel:+918923992522');
    expect(c.whatsappHref).toContain('wa.me');
  });

  it('fetchSupportTickets paginates and computes hasMore from total', async () => {
    mockTravelRequest.mockResolvedValue({
      tickets: [
        {
          _id: '64a000000000000000000001',
          ticketNumber: 'TKT-1',
          subject: 'Help',
          category: 'general',
          status: 'open',
          messageCount: 1,
          createdAt: '2026-01-01',
        },
      ],
      pagination: { page: 1, pageSize: 20, total: 45, totalPages: 3 },
    });
    const page = await fetchSupportTickets({ page: 1 });
    expect(page.tickets).toHaveLength(1);
    expect(page.tickets[0].ticketNumber).toBe('TKT-1');
    expect(page.total).toBe(45);
    expect(page.hasMore).toBe(true);
    const path = mockTravelRequest.mock.calls[0][2] as string;
    expect(path).toContain('page=1');
    expect(path).toContain('pageSize=20');
  });

  it('fetchSupportTickets reports hasMore=false at the last page', async () => {
    mockTravelRequest.mockResolvedValue({
      tickets: [],
      pagination: { page: 3, pageSize: 20, total: 45, totalPages: 3 },
    });
    const page = await fetchSupportTickets({ page: 3 });
    expect(page.hasMore).toBe(false);
  });

  it('fetchSupportTicket returns sanitized detail with messages', async () => {
    mockTravelRequest.mockResolvedValue({
      ticket: {
        _id: '64a000000000000000000001',
        ticketNumber: 'TKT-1',
        subject: 'Help',
        category: 'booking',
        status: 'in_progress',
        messages: [{ sender: 'support', message: 'On it', createdAt: '2026-01-02' }],
      },
    });
    const t = await fetchSupportTicket('64a000000000000000000001');
    expect(t.messages).toHaveLength(1);
    expect(t.messages[0].sender).toBe('support');
    expect(t.status).toBe('in_progress');
  });

  it('createSupportTicket sends only allowed fields — never priority/userId/status', async () => {
    mockTravelRequest.mockResolvedValue({
      success: true,
      ticket: { _id: '64a000000000000000000009', ticketNumber: 'TKT-9', status: 'open' },
    });
    const res = await createSupportTicket({
      subject: 'Need help',
      category: 'payment',
      message: 'Payment did not reflect.',
      bookingReference: 'P11A-HOTEL-001',
      clientRequestId: 'p12-test-0001',
    });
    expect(res.ticketNumber).toBe('TKT-9');
    const [, method, path, body] = mockTravelRequest.mock.calls[0] as [boolean, string, string, Record<string, unknown>];
    expect(method).toBe('POST');
    expect(path).toBe('/api/traveller/support');
    expect(Object.keys(body).sort()).toEqual(['bookingReference', 'category', 'clientRequestId', 'message', 'subject']);
  });

  it('createSupportTicket omits bookingReference when absent', async () => {
    mockTravelRequest.mockResolvedValue({ success: true, ticket: { _id: 'x', ticketNumber: 'T', status: 'open' } });
    await createSupportTicket({ subject: 'S', category: 'general', message: 'Long enough message', clientRequestId: 'p12-x-00000001' });
    const body = mockTravelRequest.mock.calls[0][3] as Record<string, unknown>;
    expect('bookingReference' in body).toBe(false);
  });

  it('replyToSupportTicket posts to the owned detail route', async () => {
    mockTravelRequest.mockResolvedValue({ success: true });
    await replyToSupportTicket('64a000000000000000000001', 'More detail');
    const [, method, path, body] = mockTravelRequest.mock.calls[0] as [boolean, string, string, Record<string, unknown>];
    expect(method).toBe('POST');
    expect(path).toBe('/api/traveller/support/64a000000000000000000001');
    expect(body).toEqual({ message: 'More detail' });
  });
});
