import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppInput } from '@/components/ui/AppInput';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { TravelGate } from '@/components/travel/TravelGate';
import { useAuth } from '@/context/AuthContext';
import { isSupportApiEnabled } from '@/config/environment';
import { fetchSupportTicket, replyToSupportTicket } from '@/services/supportApi';
import type { SupportTicketDetail } from '@/types/support';
import {
  supportCategoryLabel,
  supportFormatDateTime,
  supportStatusColor,
  supportStatusLabel,
} from '@/utils/supportDisplay';
import { validateReply } from '@/utils/supportValidation';
import { createRequestGuard } from '@/utils/requestGuard';
import { Colors, Radius, Spacing } from '@/constants/theme';

const enabled = isSupportApiEnabled();

function newReplyRequestId(): string {
  return `p12re-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export default function RequestDetailScreen() {
  const { status, user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();

  if (!enabled) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Support request" />
        <TravelGate enabled={false} moduleLabel="Support services">
          {null}
        </TravelGate>
      </ScreenContainer>
    );
  }
  if (status !== 'authenticated') {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Support request" />
        <EmptyState
          icon="support"
          title="Sign in to view this request"
          message="Support request details are private to your account."
          actionLabel="Sign In"
          onAction={() => router.push(`/login?next=/support/request/${id ?? ''}`)}
        />
      </ScreenContainer>
    );
  }
  if (!id || !/^[a-f0-9]{24}$/i.test(id)) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Support request" />
        <EmptyState icon="error" title="Invalid request link" message="This support request link is not valid." />
      </ScreenContainer>
    );
  }
  return <RequestDetail key={`${user?.id ?? 'unknown'}:${id}`} id={id} />;
}

function RequestDetail({ id }: { id: string }) {
  const [ticket, setTicket] = useState<SupportTicketDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reply, setReply] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const guardRef = useRef(createRequestGuard());
  // Stable per composed reply so a retry after a network failure cannot
  // duplicate the message; regenerated after each successful send.
  const replyRequestIdRef = useRef(newReplyRequestId());

  const load = useCallback(async () => {
    const session = guardRef.current.begin();
    setLoading(true);
    setError(false);
    try {
      const t = await fetchSupportTicket(id, session.signal);
      if (session.stale()) return;
      setTicket(t);
    } catch {
      if (!session.stale()) setError(true);
    } finally {
      if (!session.stale()) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const guard = guardRef.current;
    const kickoff = Promise.resolve().then(() => load());
    void kickoff;
    return () => guard.invalidate();
  }, [load]);

  const sendReply = async () => {
    if (sending) return;
    const problem = validateReply(reply);
    if (problem) {
      setReplyError(problem);
      return;
    }
    setReplyError(null);
    setSending(true);
    setSendError(null);
    try {
      await replyToSupportTicket(id, reply.trim(), replyRequestIdRef.current);
      replyRequestIdRef.current = newReplyRequestId();
      setReply('');
      await load();
    } catch (e) {
      setSendError(e instanceof Error ? e.message : 'Could not send reply. Please try again.');
    } finally {
      setSending(false);
    }
  };

  if (loading && !ticket) {
    return (
      <ScreenContainer scroll>
        <LoadingState label="Loading request…" />
      </ScreenContainer>
    );
  }
  if (error && !ticket) {
    return (
      <ScreenContainer scroll>
        <ErrorState title="Couldn't load this request" message="Check your connection and try again." onRetry={() => void load()} />
      </ScreenContainer>
    );
  }
  if (!ticket) return null;

  const closed = ticket.status === 'closed';

  return (
    <ScreenContainer scroll padded={false}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <PageHeader title={ticket.ticketNumber} subtitle={ticket.subject} />
          </View>

          <View style={styles.metaRow}>
            <View style={[styles.statusPill, { borderColor: supportStatusColor(ticket.status) }]}>
              <AppText variant="caption" style={{ color: supportStatusColor(ticket.status), fontWeight: '600' }}>
                {supportStatusLabel(ticket.status)}
              </AppText>
            </View>
            <AppText variant="caption" color="textMuted">
              {supportCategoryLabel(ticket.category)}
            </AppText>
          </View>

          <AppCard padding="md" style={styles.card}>
            <AppText variant="caption" color="textMuted">Submitted</AppText>
            <AppText variant="bodySecondary" style={styles.metaValue}>
              {supportFormatDateTime(ticket.createdAt)}
            </AppText>
            {ticket.updatedAt && ticket.updatedAt !== ticket.createdAt ? (
              <>
                <AppText variant="caption" color="textMuted" style={styles.metaLabelGap}>
                  Last updated
                </AppText>
                <AppText variant="bodySecondary" style={styles.metaValue}>
                  {supportFormatDateTime(ticket.updatedAt)}
                </AppText>
              </>
            ) : null}
            {ticket.bookingReference ? (
              <>
                <AppText variant="caption" color="textMuted" style={styles.metaLabelGap}>
                  Related booking
                </AppText>
                <AppText variant="bodySecondary" style={styles.metaValue}>
                  {ticket.bookingReference}
                </AppText>
              </>
            ) : null}
            {ticket.relatedRecord ? (
              <AppText variant="caption" color="textMuted" style={styles.metaLabelGap}>
                {ticket.relatedRecord.kind === 'enquiry' ? 'Linked enquiry' : ticket.relatedRecord.kind === 'cab' ? 'Linked cab booking' : 'Linked booking'}:{' '}
                {ticket.relatedRecord.reference}
              </AppText>
            ) : null}
          </AppCard>

          {/* Thread */}
          <AppText variant="cardTitle" style={styles.threadTitle}>
            Conversation
          </AppText>
          {ticket.messages.length === 0 ? (
            <AppText variant="bodySecondary" color="textMuted">
              No messages yet.
            </AppText>
          ) : (
            ticket.messages.map((m, i) => {
              const mine = m.sender === 'user';
              return (
                <View key={i} style={[styles.bubbleWrap, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  <AppText variant="caption" color="textMuted" style={styles.bubbleSender}>
                    {mine ? 'You' : 'Yatra Expertz Support'}
                  </AppText>
                  <View style={[styles.bubble, mine ? styles.bubbleMineBg : styles.bubbleTheirsBg]}>
                    <AppText variant="bodySecondary" style={mine ? styles.bubbleMineText : undefined}>
                      {m.message}
                    </AppText>
                  </View>
                  <AppText variant="caption" color="textMuted">
                    {supportFormatDateTime(m.createdAt)}
                  </AppText>
                </View>
              );
            })
          )}

          {/* Reply — only via the verified reply endpoint */}
          {closed ? (
            <AppText variant="caption" color="textMuted" style={styles.closedNote}>
              This request is closed. Raise a new request if you need further help.
            </AppText>
          ) : (
            <View style={styles.replyBox}>
              <AppInput
                label="Add a reply"
                value={reply}
                onChangeText={setReply}
                placeholder="Add more details for our team…"
                multiline
                numberOfLines={3}
                maxLength={5000}
                error={replyError ?? undefined}
                containerStyle={styles.replyInput}
                style={styles.replyText}
              />
              {sendError ? (
                <AppText variant="caption" color="error" style={styles.sendError}>
                  {sendError}
                </AppText>
              ) : null}
              <AppButton
                title={sending ? 'Sending…' : 'Send reply'}
                size="small"
                loading={sending}
                disabled={sending}
                onPress={() => void sendReply()}
                style={styles.sendButton}
              />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl, flexGrow: 1 },
  header: { paddingTop: Spacing.lg },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.sm },
  statusPill: { borderWidth: 1, borderRadius: Radius.pill, paddingHorizontal: Spacing.sm, paddingVertical: 2 },
  card: { marginTop: Spacing.md },
  metaLabelGap: { marginTop: Spacing.sm },
  metaValue: { marginTop: 2 },
  threadTitle: { marginTop: Spacing.xl, marginBottom: Spacing.sm },
  bubbleWrap: { marginTop: Spacing.sm, maxWidth: '85%' },
  bubbleMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  bubbleTheirs: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubbleSender: { marginBottom: 2 },
  bubble: { borderRadius: Radius.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  bubbleMineBg: { backgroundColor: Colors.primary },
  bubbleTheirsBg: { backgroundColor: Colors.surfaceMuted, borderWidth: 1, borderColor: Colors.border },
  bubbleMineText: { color: Colors.textOnPrimary },
  closedNote: { marginTop: Spacing.lg },
  replyBox: { marginTop: Spacing.lg },
  replyInput: { marginTop: 0 },
  replyText: { minHeight: 80, textAlignVertical: 'top' },
  sendError: { marginTop: Spacing.xs },
  sendButton: { marginTop: Spacing.sm, alignSelf: 'flex-end' },
});
