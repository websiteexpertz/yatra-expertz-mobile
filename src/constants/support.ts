import type { IconName } from '@/constants/icons';

/**
 * Phase 12 — support domain constants. Categories mirror the backend
 * allowlist in app/api/traveller/support/route.ts; topics map to services
 * the app actually supports (no flight/bus/train ticketing claims).
 */

export const SUPPORT_CATEGORIES = [
  { value: 'booking', label: 'Booking issue' },
  { value: 'payment', label: 'Payment issue' },
  { value: 'refund', label: 'Refund' },
  { value: 'documents', label: 'Documents & invoices' },
  { value: 'modification', label: 'Modification enquiry' },
  { value: 'cancellation', label: 'Cancellation enquiry' },
  { value: 'account', label: 'Account issue' },
  { value: 'property', label: 'Property issue' },
  { value: 'feedback', label: 'Feedback' },
  { value: 'general', label: 'General assistance' },
] as const;

export type SupportCategoryValue = (typeof SUPPORT_CATEGORIES)[number]['value'];

/** Issue types offered inside the create-request form. */
export const SUPPORT_ISSUE_TYPES = [
  { value: 'booking_info', label: 'Booking information', category: 'booking' },
  { value: 'payment_status', label: 'Payment status assistance', category: 'payment' },
  { value: 'document_unavailable', label: 'Document unavailable', category: 'documents' },
  { value: 'modification', label: 'Modification enquiry', category: 'modification' },
  { value: 'cancellation', label: 'Cancellation enquiry', category: 'cancellation' },
  { value: 'refund', label: 'Refund enquiry', category: 'refund' },
  { value: 'other', label: 'Other assistance', category: 'general' },
] as const;

export type SupportIssueTypeValue = (typeof SUPPORT_ISSUE_TYPES)[number]['value'];

/** Dashboard topic tiles → they deep-link into FAQs or the request form. */
export type SupportTopic = {
  key: string;
  label: string;
  icon: IconName;
  /** FAQ category filter applied on the FAQ screen, if any. */
  faqCategory?: string;
  /** Preselected support category for a new request, if any. */
  requestCategory?: SupportCategoryValue;
};

export const SUPPORT_TOPICS: SupportTopic[] = [
  { key: 'stays', label: 'Hotels & Stays', icon: 'hotels', faqCategory: 'Bookings', requestCategory: 'booking' },
  { key: 'flights', label: 'Flight Enquiries', icon: 'flights', faqCategory: 'General', requestCategory: 'general' },
  { key: 'buses', label: 'Bus Enquiries', icon: 'buses', faqCategory: 'General', requestCategory: 'general' },
  { key: 'cabs', label: 'Cab Bookings', icon: 'cabs', faqCategory: 'Cabs', requestCategory: 'booking' },
  { key: 'trains', label: 'Train Information', icon: 'trains', faqCategory: 'Trains', requestCategory: 'general' },
  { key: 'packages', label: 'Holiday Packages', icon: 'packages', faqCategory: 'Packages', requestCategory: 'booking' },
  { key: 'events', label: 'Events & Experiences', icon: 'explore', faqCategory: 'General', requestCategory: 'general' },
  { key: 'payments', label: 'Payments & Refunds', icon: 'receipt', faqCategory: 'Payments', requestCategory: 'payment' },
  { key: 'documents', label: 'Booking Documents', icon: 'ticket', faqCategory: 'Payments', requestCategory: 'documents' },
  { key: 'account', label: 'Login & Account', icon: 'userPlus', faqCategory: 'Account', requestCategory: 'account' },
  { key: 'general', label: 'General Assistance', icon: 'help', requestCategory: 'general' },
];

export const SUPPORT_PAGE_SIZE = 20;
