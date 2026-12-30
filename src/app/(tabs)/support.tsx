import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppIcon } from '@/components/ui/AppIcon';
import { AppText } from '@/components/ui/AppText';
import { SearchBar } from '@/components/ui/SearchBar';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { TravelGate } from '@/components/travel/TravelGate';
import { useAuth } from '@/context/AuthContext';
import { isSupportApiEnabled } from '@/config/environment';
import { SUPPORT_TOPICS } from '@/constants/support';
import { fetchFaqs, fetchSupportContact, fetchSupportTickets } from '@/services/supportApi';
import type { FaqItem, SupportContactInfo, SupportTicketSummary } from '@/types/support';
import { Colors, Radius, Spacing } from '@/constants/theme';
import type { IconName } from '@/constants/icons';

const supportEnabled = isSupportApiEnabled();

export default function SupportScreen() {
  const { status, user } = useAuth();
  const authenticated = status === 'authenticated';

  if (!supportEnabled) {
    return (
      <ScreenContainer scroll>
        <PageHeader title="Help & Support" subtitle="We're here to help with your travels" />
        <TravelGate enabled={false} moduleLabel="Support services">
          {null}
        </TravelGate>
      </ScreenContainer>
    );
  }
  // Public help content is available to guests; private history requires
  // sign-in — the requests row and booking assistance gate themselves.
  return <SupportDashboard key={user?.id ?? 'guest'} authenticated={authenticated} />;
}

function SupportDashboard({ authenticated }: { authenticated: boolean }) {
  const [query, setQuery] = useState('');
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [contact, setContact] = useState<SupportContactInfo | null>(null);
  const [recentTickets, setRecentTickets] = useState<SupportTicketSummary[]>([]);
  const [helpError, setHelpError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [f, c] = await Promise.all([fetchFaqs(), fetchSupportContact()]);
        if (cancelled) return;
        setFaqs(f);
        setContact(c);
      } catch {
        if (!cancelled) setHelpError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadRecent = useCallback(async () => {
    if (!authenticated) {
      setRecentTickets([]);
      return;
    }
    try {
      const page = await fetchSupportTickets({ page: 1, pageSize: 3 });
      setRecentTickets(page.tickets);
    } catch {
      setRecentTickets([]);
    }
  }, [authenticated]);

  useEffect(() => {
    const kickoff = Promise.resolve().then(() => loadRecent());
    void kickoff;
  }, [loadRecent]);

  const faqPreview = faqs.slice(0, 4);
  const filteredPreview = query.trim()
    ? faqs.filter((f) => `${f.question} ${f.answer}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 4)
    : faqPreview;

  return (
    <ScreenContainer scroll>
      <PageHeader title="Help & Support" subtitle="Answers, contacts and assistance for your trips" />

      <View style={styles.searchWrap}>
        <SearchBar
          placeholder="Search help topics…"
          value={query}
          onChangeText={setQuery}
          accessibilityLabel="Search help topics"
        />
      </View>
      {query.trim() ? (
        <AppButton
          title="See all matching FAQs"
          variant="text"
          size="small"
          onPress={() => router.push({ pathname: '/support/faqs', params: { q: query.trim() } })}
          style={styles.seeAll}
        />
      ) : null}

      {/* Booking assistance */}
      <AppCard padding="md" style={styles.card}>
        <View style={styles.row}>
          <View style={[styles.iconBubble, { backgroundColor: Colors.primaryLight }]}>
            <AppIcon name="ticket" size={22} color={Colors.primary} />
          </View>
          <View style={styles.rowText}>
            <AppText variant="cardTitle">Booking assistance</AppText>
            <AppText variant="bodySecondary" color="textSecondary">
              Get help with a specific booking, payment, document or change.
            </AppText>
          </View>
        </View>
        <AppButton
          title={authenticated ? 'Select a booking' : 'Sign in to link a booking'}
          variant="secondary"
          size="small"
          leadingIcon="trips"
          onPress={() =>
            authenticated ? router.push('/support/bookings') : router.push('/login?next=/support/bookings')
          }
          style={styles.cardAction}
        />
      </AppCard>

      {/* Topic grid */}
      <SectionHeader title="How can we help?" />
      <View style={styles.topicGrid}>
        {SUPPORT_TOPICS.map((topic) => (
          <Pressable
            key={topic.key}
            accessibilityRole="button"
            accessibilityLabel={topic.label}
            onPress={() => {
              if (topic.faqCategory) {
                router.push({ pathname: '/support/faqs', params: { category: topic.faqCategory } });
              } else {
                router.push({ pathname: '/support/create-request', params: { category: topic.requestCategory ?? 'general' } });
              }
            }}
            style={({ pressed }) => [styles.topicTile, pressed && styles.tilePressed]}
          >
            <AppIcon name={topic.icon as IconName} size={20} color={Colors.primary} />
            <AppText variant="caption" numberOfLines={2} style={styles.topicLabel}>
              {topic.label}
            </AppText>
          </Pressable>
        ))}
      </View>

      {/* FAQs */}
      <SectionHeader
        title="Frequently asked questions"
        actionLabel="View all"
        onAction={() => router.push('/support/faqs')}
      />
      {helpError ? (
        <AppText variant="caption" color="textMuted">
          FAQs are unavailable right now.
        </AppText>
      ) : filteredPreview.length === 0 ? (
        <AppText variant="caption" color="textMuted">
          {query.trim() ? 'No matching questions — try different words or contact support.' : 'No FAQs published yet.'}
        </AppText>
      ) : (
        <AppCard padding="none" style={styles.faqCard}>
          {filteredPreview.map((f, i) => (
            <Pressable
              key={f.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/support/faqs', params: { q: f.question } })}
              style={[styles.faqRow, i > 0 && styles.faqRowDivider]}
            >
              <AppText variant="body" numberOfLines={2} style={styles.faqQuestion}>
                {f.question}
              </AppText>
              <AppIcon name="chevronRight" size={16} color={Colors.textMuted} />
            </Pressable>
          ))}
        </AppCard>
      )}

      {/* Contact */}
      <SectionHeader title="Contact customer assistance" />
      <AppCard padding="md" style={styles.card}>
        {contact?.businessHours ? (
          <AppText variant="caption" color="textSecondary" style={styles.hours}>
            Support hours: {contact.businessHours}
          </AppText>
        ) : null}
        <View style={styles.contactRow}>
          {contact?.phoneHref ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Call ${contact.phoneDisplay ?? 'support'}`}
              onPress={() => router.push({ pathname: '/support/contact' })}
              style={styles.contactChip}
            >
              <AppIcon name="phone" size={16} color={Colors.primary} />
              <AppText variant="caption" color="primary">Call</AppText>
            </Pressable>
          ) : null}
          {contact?.whatsappHref ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Chat on WhatsApp"
              onPress={() => router.push({ pathname: '/support/contact' })}
              style={styles.contactChip}
            >
              <AppIcon name="globe" size={16} color={Colors.primary} />
              <AppText variant="caption" color="primary">WhatsApp</AppText>
            </Pressable>
          ) : null}
          {contact?.email ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Email ${contact.email}`}
              onPress={() => router.push({ pathname: '/support/contact' })}
              style={styles.contactChip}
            >
              <AppIcon name="mail" size={16} color={Colors.primary} />
              <AppText variant="caption" color="primary">Email</AppText>
            </Pressable>
          ) : null}
        </View>
        <AppButton
          title="View all contact options"
          variant="outline"
          size="small"
          onPress={() => router.push('/support/contact')}
          style={styles.cardAction}
        />
      </AppCard>

      {/* Raise request + my requests */}
      <AppButton
        title="Raise a Support Request"
        variant="primary"
        fullWidth
        leadingIcon="plus"
        onPress={() =>
          authenticated ? router.push('/support/create-request') : router.push('/login?next=/support/create-request')
        }
        style={styles.raiseButton}
      />

      <AppCard padding="md" style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <AppText variant="cardTitle">My Support Requests</AppText>
            <AppText variant="bodySecondary" color="textSecondary">
              Track replies and status of requests you have raised.
            </AppText>
          </View>
          <AppButton
            title={authenticated ? 'View all' : 'Sign in'}
            variant="text"
            size="small"
            onPress={() =>
              authenticated ? router.push('/support/requests') : router.push('/login?next=/support/requests')
            }
          />
        </View>
        {!authenticated ? (
          <AppText variant="caption" color="textMuted" style={styles.signInHint}>
            Sign in to see your support request history.
          </AppText>
        ) : recentTickets.length > 0 ? (
          <View style={styles.recentList}>
            {recentTickets.map((t) => (
              <Pressable
                key={t.id}
                accessibilityRole="button"
                onPress={() => router.push(`/support/request/${t.id}`)}
                style={styles.recentRow}
              >
                <AppText variant="body" numberOfLines={1} style={styles.recentSubject}>
                  {t.subject}
                </AppText>
                <AppText variant="caption" color="textMuted">
                  {t.ticketNumber}
                </AppText>
              </Pressable>
            ))}
          </View>
        ) : (
          <AppText variant="caption" color="textMuted" style={styles.signInHint}>
            No support requests yet.
          </AppText>
        )}
      </AppCard>

      {/* Feedback */}
      <AppCard padding="md" style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <AppText variant="cardTitle">Share feedback</AppText>
            <AppText variant="bodySecondary" color="textSecondary">
              Tell us about your experience — it goes straight to our support team.
            </AppText>
          </View>
          <AppButton
            title="Give feedback"
            variant="secondary"
            size="small"
            onPress={() =>
              authenticated ? router.push('/support/feedback') : router.push('/login?next=/support/feedback')
            }
          />
        </View>
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  searchWrap: { marginTop: Spacing.lg },
  seeAll: { alignSelf: 'flex-start', marginTop: Spacing.xs },
  card: { marginTop: Spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  rowText: { flex: 1 },
  iconBubble: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardAction: { marginTop: Spacing.md, alignSelf: 'flex-start' },
  topicGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  topicTile: {
    width: '31%',
    minHeight: 84,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.sm,
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  tilePressed: { opacity: 0.7 },
  topicLabel: { color: Colors.textPrimary, fontWeight: '600' },
  faqCard: { marginTop: Spacing.sm },
  faqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  faqRowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  faqQuestion: { flex: 1, color: Colors.textPrimary },
  hours: { marginBottom: Spacing.sm },
  contactRow: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' },
  contactChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  raiseButton: { marginTop: Spacing.xl },
  signInHint: { marginTop: Spacing.sm },
  recentList: { marginTop: Spacing.sm, gap: Spacing.xs },
  recentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  recentSubject: { flex: 1, color: Colors.textPrimary },
});
