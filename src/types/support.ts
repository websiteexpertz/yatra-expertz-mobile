/** Phase 12 — Help & Support contracts (mirror verified backend shapes). */

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export type SupportRelatedKind = 'booking' | 'cab' | 'enquiry';

export type SupportRelatedRecord = {
  kind: SupportRelatedKind | string;
  id: string;
  reference: string;
};

export type SupportTicketSummary = {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  status: string;
  bookingReference: string | null;
  relatedRecord: SupportRelatedRecord | null;
  lastMessage: string | null;
  messageCount: number;
  createdAt: string | null;
  updatedAt: string | null;
};

export type SupportMessage = {
  /** 'user' = traveller, anything else renders as support staff. */
  sender: 'user' | 'support' | string;
  message: string;
  createdAt: string | null;
};

export type SupportTicketDetail = SupportTicketSummary & {
  messages: SupportMessage[];
};

export type SupportTicketPage = {
  tickets: SupportTicketSummary[];
  page: number;
  pageSize: number;
  total: number | null;
  totalPages: number | null;
  hasMore: boolean;
};

export type SupportCreateInput = {
  subject: string;
  category: string;
  message: string;
  bookingReference?: string;
  clientRequestId: string;
};

export type SupportCreateResult = {
  ticketId: string;
  ticketNumber: string;
  status: string;
  deduplicated: boolean;
};

export type FaqItem = {
  id: string;
  question: string;
  answer: string;
  category: string;
  order: number;
};

export type SupportContactInfo = {
  email: string | null;
  phoneDisplay: string | null;
  phoneHref: string | null;
  whatsappDisplay: string | null;
  whatsappHref: string | null;
  businessHours: string | null;
  note: string | null;
};

/** A selectable record for "booking assistance" — sourced from My Trips. */
export type SupportBookingOption = {
  key: string;
  kind: 'booking' | 'cab' | 'enquiry';
  reference: string;
  title: string;
  subtitle: string;
  statusLabel: string;
};
