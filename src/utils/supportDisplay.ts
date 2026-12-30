import { Colors } from '@/constants/theme';
import type { SupportTicketStatus } from '@/types/support';

const STATUS_LABELS: Record<SupportTicketStatus, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

/** Map a backend ticket status to a display label; unknown → honest fallback. */
export function supportStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Status unavailable';
  return STATUS_LABELS[status as SupportTicketStatus] ?? 'Status unavailable';
}

export function supportStatusColor(status: string | null | undefined): string {
  switch (status) {
    case 'open':
      return Colors.info;
    case 'in_progress':
      return Colors.warning;
    case 'resolved':
      return Colors.success;
    default:
      return Colors.textMuted;
  }
}

export function supportCategoryLabel(category: string | null | undefined): string {
  if (!category) return 'General';
  const map: Record<string, string> = {
    booking: 'Booking',
    payment: 'Payment',
    refund: 'Refund',
    documents: 'Documents',
    modification: 'Modification',
    cancellation: 'Cancellation',
    account: 'Account',
    feedback: 'Feedback',
    property: 'Property',
    general: 'General',
  };
  return map[category] ?? category;
}

export function supportFormatDate(value: string | null | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function supportFormatDateTime(value: string | null | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
