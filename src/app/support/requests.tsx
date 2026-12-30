import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FilterChip } from '@/components/ui/FilterChip';
import { LoadingState } from '@/components/ui/LoadingState';
import { SearchBar } from '@/components/ui/SearchBar';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { TravelGate } from '@/components/travel/TravelGate';
import { useAuth } from '@/context/AuthContext';
import { isSupportApiEnabled } from '@/config/environment';
import { useSupportTickets } from '@/hooks/useSupport';
import type { SupportTicketSummary } from '@/types/support';
import { supportFormatDate, supportStatusColor, supportStatusLabel } from '@/utils/supportDisplay';
import { Colors, Radius, Spacing } from '@/constants/theme';

const enabled = isSupportApiEnabled();

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'closed', label: 'Closed' },
] as const;

export default function RequestsScreen() {
  const { status, user } = useAuth();

  if (!enabled) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="My Support Requests" />
        <TravelGate enabled={false} moduleLabel="Support services">
          {null}
        </TravelGate>
      </ScreenContainer>
    );
  }
  if (status !== 'authenticated') {
    return (
      <ScreenContainer scroll>
        <PageHeader title="My Support Requests" />
        <EmptyState
          icon="support"
          title="Sign in to view your requests"
          message="Your support request history is linked to your Yatra Expertz account."
          actionLabel="Sign In"
          onAction={() => router.push('/login?next=/support/requests')}
        />
      </ScreenContainer>
    );
  }
  return <RequestsList key={user?.id ?? 'unknown'} />;
}

function RequestsList() {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  // Debounce search so each keystroke doesn't fire a request.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  const { state, load } = useSupportTickets({
    enabled: true,
    status: statusFilter === 'all' ? undefined : statusFilter,
    search: debouncedQuery || undefined,
  });

  const onRefresh = useCallback(() => void load('refresh'), [load]);
  const onEndReached = useCallback(() => void load('more'), [load]);

  return (
    <ScreenContainer scroll={false} padded={false}>
      <View style={styles.header}>
        <PageHeader title="My Support Requests" subtitle="Track replies and status" />
      </View>

      <View style={styles.controls}>
        <SearchBar
          placeholder="Search requests…"
          value={query}
          onChangeText={setQuery}
          accessibilityLabel="Search support requests"
        />
        <View style={styles.chipRow}>
          {STATUS_FILTERS.map((f) => (
            <FilterChip
              key={f.key}
              label={f.label}
              selected={statusFilter === f.key}
              onPress={() => setStatusFilter(f.key)}
            />
          ))}
        </View>
      </View>

      {state.loading && state.tickets.length === 0 ? (
        <LoadingState label="Loading your requests…" />
      ) : state.error && state.tickets.length === 0 ? (
        <ErrorState title="Couldn't load requests" message="Check your connection and try again." onRetry={() => void load('initial')} />
      ) : (
        <FlatList
          data={state.tickets}
          keyExtractor={(t) => t.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={state.refreshing} onRefresh={onRefresh} tintColor={Colors.primary} colors={[Colors.primary]} />
          }
          onEndReached={onEndReached}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={
            <EmptyState
              icon="inbox"
              title="No support requests"
              message="When you raise a request it will appear here with its reference number and status."
              actionLabel="Raise a request"
              onAction={() => router.push('/support/create-request')}
            />
          }
          ListFooterComponent={
            state.loadingMore ? (
              <LoadingState label="Loading more…" />
            ) : state.total !== null ? (
              <AppText variant="caption" color="textMuted" style={styles.footerNote}>
                {state.tickets.length} of {state.total} requests
              </AppText>
            ) : (
              <View />
            )
          }
          renderItem={({ item }) => <TicketRow ticket={item} />}
        />
      )}
    </ScreenContainer>
  );
}

function TicketRow({ ticket }: { ticket: SupportTicketSummary }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${ticket.subject}, ${ticket.ticketNumber}`}
      onPress={() => router.push(`/support/request/${ticket.id}`)}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.rowTop}>
        <AppText variant="body" numberOfLines={1} style={styles.subject}>
          {ticket.subject}
        </AppText>
        <View style={[styles.statusPill, { borderColor: supportStatusColor(ticket.status) }]}>
          <AppText variant="caption" style={{ color: supportStatusColor(ticket.status), fontWeight: '600' }}>
            {supportStatusLabel(ticket.status)}
          </AppText>
        </View>
      </View>
      <View style={styles.rowMeta}>
        <AppText variant="caption" color="textMuted">
          {ticket.ticketNumber}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {supportFormatDate(ticket.updatedAt ?? ticket.createdAt)}
        </AppText>
        {ticket.bookingReference ? (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            Booking: {ticket.bookingReference}
          </AppText>
        ) : null}
      </View>
      {ticket.lastMessage ? (
        <AppText variant="caption" color="textSecondary" numberOfLines={2} style={styles.lastMessage}>
          {ticket.lastMessage}
        </AppText>
      ) : null}
      <AppIcon name="chevronRight" size={16} color={Colors.textMuted} style={styles.chevron} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg },
  controls: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, gap: Spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  listContent: { padding: Spacing.lg, gap: Spacing.sm, flexGrow: 1 },
  row: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  rowPressed: { opacity: 0.75 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  subject: { flex: 1, color: Colors.textPrimary, fontWeight: '600' },
  statusPill: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  rowMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md, marginTop: Spacing.xs },
  lastMessage: { marginTop: Spacing.xs },
  chevron: { position: 'absolute', right: Spacing.md, top: Spacing.md },
  footerNote: { textAlign: 'center', marginTop: Spacing.md },
});
